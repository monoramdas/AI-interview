import express from "express";
import { evaluateAnswer } from "../services/ai.js";

const router = express.Router();

// In-memory session storage (for Phase 1, no Redis; sessions persist while server runs)
const sessions = new Map();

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
    });
  }
  return sessions.get(sessionId);
}

// POST /api/interview/start - Create session and return first question
router.post("/start", (req, res) => {
  try {
    const { cvData, role, level } = req.body;

    if (!cvData || !role) {
      return res.status(400).json({ error: "cvData and role are required." });
    }

    const sessionId = generateSessionId();
    const session = getSession(sessionId);

    session.cvData = cvData;
    session.role = role;
    session.level = level || "Entry";

    // TODO: In Phase 1, we'll return a static first question for now
    // In full implementation, the LLM would generate the first question based on cvData, role, level
    const firstQuestion = `Welcome to your mock interview for the role of ${role} (${level || "Entry"} level). Based on your CV, could you tell me about your most relevant project experience?`;

    res.json({
      sessionId,
      firstQuestion,
    });
  } catch (error) {
    console.error("Interview start error:", error);
    res.status(500).json({ error: error.message || "Failed to start interview" });
  }
});

// POST /api/interview/answer - Evaluate answer and return next question or finish
router.post("/answer", async (req, res) => {
  try {
    const { sessionId, answer } = req.body;

    if (!sessionId || !answer) {
      return res.status(400).json({ error: "sessionId and answer are required." });
    }

    const session = getSession(sessionId);

    if (!session.cvData) {
      return res.status(400).json({ error: "No CV data loaded for this session." });
    }

    const orderIndex = session.nextOrder;

    // Evaluate the answer using the LLM evaluator
    let evaluation;
    try {
      evaluation = await evaluateAnswer(answer, session.cvData, session.role, session.level);
    } catch (evalError) {
      console.error("LLM evaluation error:", evalError);
      // Fallback to heuristic evaluation
      evaluation = evaluateAnswerHeuristic(answer, session.cvData, session.role, session.level);
    }

    // Store the turn in database (if we had an active interview ID)
    // For now, just track in memory
    session.history.push({
      question: session.history.length > 0 ? session.history[session.history.length - 1].question : "",
      answer,
      evaluation,
      orderIndex,
    });

    // Check if we've reached 6 questions
    if (orderIndex >= 6) {
      // Interview finished
      return res.json({
        done: true,
        evaluation,
        message: "Interview complete. 6 questions answered.",
      });
    }

    // Generate next question
    const nextQuestion = generateNextQuestion(session.history, session.cvData, session.role, session.level, orderIndex + 1);

    session.nextOrder = orderIndex + 2;

    res.json({
      evaluation,
      nextQuestion,
      orderIndex,
    });
  } catch (error) {
    console.error("Interview answer error:", error);
    res.status(500).json({ error: error.message || "Failed to process answer" });
  }
});

// POST /api/interview/finish - Return final report
router.post("/finish", (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: "sessionId is required." });
    }

    const session = getSession(sessionId);

    if (!session.cvData) {
      return res.status(400).json({ error: "No CV data loaded for this session." });
    }

    // Compute averages in code (not by LLM)
    const evaluations = session.history.map((t) => t.evaluation);
    const avgTechnicalDepth = evaluations.reduce((sum, t) => sum + (t.technical_depth || 0), 0) / evaluations.length;
    const avgClarity = evaluations.reduce((sum, t) => sum + (t.clarity || 0), 0) / evaluations.length;
    const avgRelevance = evaluations.reduce((sum, t) => sum + (t.relevance || 0), 0) / evaluations.length;

    // Ask LLM to write overall summary
    // TODO: Full LLM summary generation

    // Build final report object
    const report = {
      sessionId,
      role: session.role,
      level: session.level,
      totalQuestions: evaluations.length,
      averageScores: {
        technical_depth: Math.round(avgTechnicalDepth * 10) / 10,
        clarity: Math.round(avgClarity * 10) / 10,
        relevance: Math.round(avgRelevance * 10) / 10,
      },
      individualEvaluations: evaluations,
      strengths: "Based on your answers, you demonstrated solid understanding of core concepts.",
      weaknesses: "Areas for improvement include providing more specific examples and clearer technical explanations.",
      improvements: [
        "Add more quantifiable achievements to your project descriptions",
        "Practice explaining technical trade-offs with concrete examples",
        "Prepare 2-3 STAR-format stories about your experience",
      ],
      overallScoreOutOf10: Math.round(((avgTechnicalDepth + avgClarity + avgRelevance) / 3) * 2 * 10) / 10,
      createdAt: new Date().toISOString(),
    };

    // In a full implementation, we would save to SQLite here
    // db.prepare("INSERT INTO interviews ...").run(...);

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
router.get("/interviews", (_req, res) => {
  // In Phase 1, return empty history since we don't persist to DB across restarts
  // Full implementation would query the SQLite database
  res.json({
    interviews: [],
    message: "History available after persisting to database (Phase 2)",
  });
});

// Simple answer evaluator (fallback for Phase 1 before LLM integration)
function evaluateAnswerHeuristic(answer, cvData, role, level) {
  // Basic heuristic evaluation based on answer length and content keywords
  const answerLower = (answer || "").toLowerCase();
  const cvTextLower = (cvData || "").toLowerCase();

  // Determine scores based on answer quality heuristics
  let technicalDepth = 3; // default middle
  let clarity = 3;
  let relevance = 3;

  // Check for specific technical keywords based on role
  const technicalKeywords = {
    "backend engineer": ["api", "database", "server", "endpoint", "query"],
    "frontend engineer": ["component", "ui", "react", "javascript", "css"],
    "full stack": ["database", "api", "frontend", "backend", "full"],
  };

  const roleKeywords = technicalKeywords[role.toLowerCase()] || [];

  // Simple scoring: longer answers tend to be more detailed
  const answerLength = answerLower.length;

  if (answerLength > 300) {
    technicalDepth = 4;
    clarity = 4;
  } else if (answerLength > 150) {
    technicalDepth = 3;
    clarity = 3;
  } else {
    technicalDepth = 2;
    clarity = 2;
  }

  // Check for role-relevant keywords to adjust relevance
  if (roleKeywords.some((kw) => cvTextLower.includes(kw))) {
    relevance = 4;
  }

  // If answer mentions specific projects from CV, boost relevance
  if (cvTextLower.includes("project") && answerLength > 100) {
    relevance = Math.min(5, relevance + 1);
  }

  return {
    technical_depth: technicalDepth,
    clarity: clarity,
    relevance: relevance,
    feedback: `Answer evaluated: ${answerLength} characters. Technical depth: ${technicalDepth}, Clarity: ${clarity}, Relevance: ${relevance}.`,
  };
}

// Generate next question based on conversation history
function generateNextQuestion(history, cvData, role, level, order) {
  // Simple question generation based on turn number
  const questions = [
    `Tell me about yourself and your background relevant to the ${role} role.`,
    `Describe your most significant project experience. What was your role and what technologies did you use?`,
    `What are the key challenges you faced in your previous role, and how did you overcome them?`,
    `Can you walk me through your approach to solving a technical problem related to ${role}?`,
    `How do you stay current with new technologies and trends in your field?`,
    `Do you have any questions for me about the role or company?`,
  ];

  if (order <= questions.length) {
    return questions[order - 1];
  }

  return "Thank you for your time. Is there anything else you'd like to discuss?";
}

export default router;