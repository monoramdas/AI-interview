import express from "express";
import { EdgeTTS } from "node-edge-tts";
import Interview from "../models/Interview.js";
import Turn from "../models/Turn.js";
import { evaluateAnswer, generateInterviewQuestion } from "../services/ai.js";

const router = express.Router();
const QUESTION_COUNT = 10;

// In-memory session storage (for Phase 1, no Redis; sessions persist while server runs)
// We'll still use this for real-time flow, but persist to DB for history
const sessions = new Map();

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

// Helper: generate a session ID
function generateSessionId() {
  return "session_" + Math.random().toString(36).substring(2, 15);
}

// Helper: get or create a session
function getSession(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      id: sessionId,
      cvData: null,
      role: null,
      level: null,
      history: [], // array of {question, answer, evaluation}
      nextOrder: 1,
      interviewId: null,
      currentQuestion: null,
    });
  }
  return sessions.get(sessionId);
}

function createReport(session, history) {
  const evaluations = history.map((turn) => turn.evaluation);
  const average = (field) =>
    evaluations.reduce((sum, evaluation) => sum + (evaluation[field] || 0), 0) / evaluations.length;
  const averageScores = {
    technical_depth: Math.round(average("technical_depth") * 10) / 10,
    clarity: Math.round(average("clarity") * 10) / 10,
    relevance: Math.round(average("relevance") * 10) / 10,
  };
  const overallScoreOutOf10 =
    Math.round(((averageScores.technical_depth + averageScores.clarity + averageScores.relevance) / 3) * 2 * 10) / 10;

  return {
    sessionId: session.id,
    role: session.role,
    level: session.level,
    totalQuestions: evaluations.length,
    averageScores,
    individualEvaluations: evaluations,
    strengths: Object.entries(averageScores)
      .filter(([, score]) => score >= 4)
      .map(([criterion]) => `Strong ${criterion.replace("_", " ")} demonstrated.`),
    improvements: Object.entries(averageScores)
      .filter(([, score]) => score < 3.5)
      .map(([criterion]) => `Work on improving ${criterion.replace("_", " ")}.`),
    overallScoreOutOf10,
    overallFeedback: evaluations.map((evaluation) => evaluation.feedback).filter(Boolean).join(" "),
    createdAt: new Date().toISOString(),
  };
}

// POST /api/interview/start - Create session and return first question
router.post("/start", async (req, res) => {
  try {
    const { cvData, role, level } = req.body;

    if (!cvData || !role) {
      return res.status(400).json({ error: "cvData and role are required." });
    }

    const normalizedLevel = { Entry: "Junior", Mid: "Mid-level" }[level] || level || "Junior";
    const firstQuestion = await generateInterviewQuestion(cvData, role, normalizedLevel, []);

    // Save interview record to MongoDB
    const newInterview = new Interview({
      role,
      level: normalizedLevel,
      cv_json: cvData,
    });

    const savedInterview = await newInterview.save();
    const sessionId = generateSessionId();
    const session = getSession(sessionId);
    session.cvData = cvData;
    session.role = role;
    session.level = normalizedLevel;
    session.interviewId = savedInterview._id;
    session.currentQuestion = firstQuestion;

    res.json({
      sessionId,
      firstQuestion,
      interviewId: savedInterview._id,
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

    const session = sessions.get(sessionId);

    if (!session || !session.cvData || !session.currentQuestion) {
      return res.status(400).json({ error: "No CV data loaded for this session." });
    }

    const orderIndex = session.nextOrder;
    const question = session.currentQuestion;

    // Evaluate the answer using the LLM evaluator
    const evaluation = await evaluateAnswer(answer, question, session.cvData, session.role, session.level);
    const updatedHistory = [...session.history, {
      question,
      answer,
      evaluation,
      orderIndex,
    }];
    const nextQuestion =
      orderIndex < QUESTION_COUNT
        ? await generateInterviewQuestion(session.cvData, session.role, session.level, updatedHistory)
        : null;

    await new Turn({
      interviewId: session.interviewId,
      question,
      answer,
      evaluation_json: evaluation,
      order_index: orderIndex,
    }).save();
    session.history = updatedHistory;
    session.nextOrder = orderIndex + 1;
    session.currentQuestion = nextQuestion;

    if (orderIndex === QUESTION_COUNT) {
      const report = createReport(session, session.history);
      await Interview.findByIdAndUpdate(session.interviewId, {
        final_score: report.overallScoreOutOf10,
        report_json: report,
        questionsAsked: QUESTION_COUNT,
      });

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

// POST /api/interview/finish - Return final report
router.post("/finish", async (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId is required." });
    }

    const session = sessions.get(sessionId);

    if (!session || !session.cvData) {
      return res.status(400).json({ error: "No CV data loaded for this session." });
    }

    if (session.history.length === 0) {
      return res.status(400).json({ error: "Answer at least one question before requesting a report." });
    }

    const report = createReport(session, session.history);

    // Save the report to MongoDB
    await Interview.findByIdAndUpdate(session.interviewId, {
      final_score: report.overallScoreOutOf10,
      report_json: report,
      questionsAsked: session.history.length,
    });

    res.json({
      done: true,
      report,
    });
  } catch (error) {
    console.error("Interview finish error:", error);
    res.status(500).json({ error: error.message || "Failed to generate report" });
  }
});

// GET /api/interviews - History
router.get("/interviews", async (_req, res) => {
  try {
    // Query MongoDB for all interviews with their reports
    const interviews = await Interview.find({})
      .sort({ created_at: -1 })
      .limit(50);

    res.json({
      interviews: interviews.map((interview) => ({
        id: interview._id,
        role: interview.role,
        level: interview.level,
        final_score: interview.final_score,
        created_at: interview.created_at,
        report_json: interview.report_json,
      })),
      message: "Interview history from MongoDB",
    });
  } catch (error) {
    console.error("Error fetching interviews:", error);
    res.status(500).json({ error: error.message || "Failed to fetch interview history" });
  }
});

export default router;