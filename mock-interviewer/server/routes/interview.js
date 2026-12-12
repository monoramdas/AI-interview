import express from "express";
import { EdgeTTS } from "node-edge-tts";
import Interview from "../models/Interview.js";
import Turn from "../models/Turn.js";
import { evaluateAnswer, generateInterviewQuestion } from "../services/ai.js";
import {
  QUESTION_COUNT,
  getSession,
  createSession,
  restoreSession,
  addTurnToSession,
  setCurrentQuestion,
  completeSession,
} from "../services/session.js";

const router = express.Router();

// POST /api/interview/speech - Synthesize a question with the female Edge TTS voice
router.post("/speech", async (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

  if (!text || text.length > 2000) {
    return res.status(400).json({ error: "Question text must be between 1 and 2000 characters." });
  }

  try {
    const edgeTts = new EdgeTTS({
      voice: "en-US-AriaNeural",
      lang: "en-US",
      outputFormat: "audio-24khz-48kbitrate-mono-mp3",
      timeout: 20000,
    });
    const audioChunks = [];

    for await (const chunk of edgeTts.streamAudio(text)) {
      if (res.destroyed) return;
      if (Buffer.isBuffer(chunk)) audioChunks.push(chunk);
    }

    if (res.destroyed) return;
    if (audioChunks.length === 0) {
      throw new Error("Edge TTS returned no audio.");
    }

    res.set({
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
    });
    return res.send(Buffer.concat(audioChunks));
  } catch (error) {
    console.error("Edge TTS synthesis failed:", error?.name || "UnknownError");
    return res.status(503).json({
      error: "Interviewer voice is temporarily unavailable. Please try again.",
    });
  }
});

// POST /api/interview/start - Create session and return first question
router.post("/start", async (req, res) => {
  try {
    const { cvData, role, level } = req.body;
    const userId = req.user.id;

    if (!cvData || !role) {
      return res.status(400).json({ error: "cvData and role are required." });
    }

    const normalizedLevel = { Entry: "Junior", Mid: "Mid-level" }[level] || level || "Junior";
    const firstQuestion = await generateInterviewQuestion(cvData, role, normalizedLevel, []);

    // Create session (persists interview + initial session_state in one write)
    const session = await createSession({ cvData, role, level: normalizedLevel, userId, firstQuestion });

    res.json({
      sessionId: session.id,
      firstQuestion,
      interviewId: session.interviewId,
    });
  } catch (error) {
    console.error("Interview start error:", error);
    const rateLimited = /429|rate.?limit|quota/i.test(error.message || "");
    const providerUnavailable = /not configured|API key/i.test(error.message || "");
    res.status(rateLimited || providerUnavailable ? 503 : 500).json({
      error: rateLimited
        ? "The AI service is busy. Please wait a moment and try again."
        : providerUnavailable
        ? "The AI service is not configured. Check your LLM provider and API key."
        : error.message || "Failed to start interview",
    });
  }
});

// POST /api/interview/answer - Evaluate answer and return next question or finish
router.post("/answer", async (req, res) => {
  try {
    const { sessionId, answer } = req.body;

    if (!sessionId || !answer) {
      return res.status(400).json({ error: "sessionId and answer are required." });
    }

    const session = await getSession(sessionId);

    if (!session || !session.cvData || !session.currentQuestion) {
      return res.status(400).json({ error: "No CV data loaded for this session." });
    }

    // Verify user owns this session
    if (session.userId !== req.user.id) {
      return res.status(403).json({ error: "Not authorized to access this session." });
    }

    const orderIndex = session.nextOrder;
    const question = session.currentQuestion;

    // Evaluate the answer using the LLM evaluator
    const evaluation = await evaluateAnswer(answer, question, session.cvData, session.role, session.level);

    // Generate the next question BEFORE persisting anything, so a provider
    // failure leaves the session untouched and the client can safely retry.
    const nextQuestion =
      orderIndex < QUESTION_COUNT
        ? await generateInterviewQuestion(session.cvData, session.role, session.level, [
            ...session.history,
            { question, answer, evaluation, orderIndex },
          ])
        : null;

    // Both LLM calls succeeded - persist the turn and advance the session
    await new Turn({
      interviewId: session.interviewId,
      question,
      answer,
      evaluation_json: evaluation,
      order_index: orderIndex,
    }).save();

    await addTurnToSession(session, { question, answer, evaluation, orderIndex }, nextQuestion);

    if (orderIndex === QUESTION_COUNT) {
      const report = await completeSession(session);

      return res.json({
        done: true,
        evaluation,
        report,
        message: `Interview complete. ${QUESTION_COUNT} questions answered.`,
      });
    }

    res.json({
      evaluation,
      nextQuestion,
      orderIndex: session.nextOrder,
    });
  } catch (error) {
    console.error("Interview answer error:", error);
    const rateLimited = /429|rate.?limit|quota/i.test(error.message || "");
    const providerUnavailable = /not configured|API key/i.test(error.message || "");
    res.status(rateLimited || providerUnavailable ? 503 : 500).json({
      error: rateLimited
        ? "The AI service is busy. Please wait a moment and try again."
        : providerUnavailable
        ? "The AI service is not configured. Check your LLM provider and API key."
        : error.message || "Failed to process answer",
    });
  }
});

// POST /api/interview/finish - Return final report (early finish allowed after 2 answers)
router.post("/finish", async (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId is required." });
    }

    const session = await getSession(sessionId);

    if (!session || !session.cvData) {
      return res.status(400).json({ error: "No CV data loaded for this session." });
    }

    // Verify user owns this session
    if (session.userId !== req.user.id) {
      return res.status(403).json({ error: "Not authorized to access this session." });
    }

    if (session.history.length === 0) {
      return res.status(400).json({ error: "Answer at least one question before requesting a report." });
    }

    const report = await completeSession(session);

    res.json({
      done: true,
      report,
    });
  } catch (error) {
    console.error("Interview finish error:", error);
    res.status(500).json({ error: error.message || "Failed to generate report" });
  }
});

// POST /api/interview/resume - Resume an interrupted interview session
router.post("/resume", async (req, res) => {
  try {
    const { interviewId } = req.body;

    if (!interviewId) {
      return res.status(400).json({ error: "interviewId is required." });
    }

    const interview = await Interview.findById(interviewId).lean();
    if (!interview) {
      return res.status(404).json({ error: "Interview not found." });
    }

    // Verify user owns this interview (legacy docs have no user_id)
    if (!interview.user_id || String(interview.user_id) !== req.user.id) {
      return res.status(403).json({ error: "Not authorized to access this interview." });
    }

    // Check if interview is already complete
    if (interview.final_score !== undefined && interview.report_json) {
      return res.status(400).json({ error: "This interview is already complete.", report: interview.report_json });
    }

    // Reuses the live in-memory session if one exists, else rebuilds from DB
    const session = await restoreSession(interviewId);

    if (!session) {
      return res.status(400).json({ error: "Cannot resume this interview. Session state not found." });
    }

    // All turns were saved but completion failed - finish it now
    if (session.history.length >= QUESTION_COUNT) {
      const report = await completeSession(session);
      return res.json({ done: true, report });
    }

    // If no current question, generate one
    let currentQuestion = session.currentQuestion;
    if (!currentQuestion) {
      currentQuestion = await generateInterviewQuestion(session.cvData, session.role, session.level, session.history);
      await setCurrentQuestion(session, currentQuestion);
    }

    res.json({
      sessionId: session.id,
      firstQuestion: currentQuestion,
      interviewId: session.interviewId,
      turn: session.nextOrder,
      history: session.history,
      role: session.role,
      level: session.level,
    });
  } catch (error) {
    console.error("Interview resume error:", error);
    res.status(500).json({ error: error.message || "Failed to resume interview" });
  }
});

// GET /api/interview/interviews - History (per-user)
router.get("/interviews", async (req, res) => {
  try {
    const userId = req.user.id;

    // Query MongoDB for user's interviews with their reports
    const interviews = await Interview.find({ user_id: userId })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({
      interviews: interviews.map((interview) => ({
        id: interview._id,
        role: interview.role,
        level: interview.level,
        final_score: interview.final_score,
        created_at: interview.createdAt,
        report_json: interview.report_json,
        questionsAsked: interview.questionsAsked,
      })),
      message: "Interview history from MongoDB",
    });
  } catch (error) {
    console.error("Error fetching interviews:", error);
    res.status(500).json({ error: error.message || "Failed to fetch interview history" });
  }
});

export default router;