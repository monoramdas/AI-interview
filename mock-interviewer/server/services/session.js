import Interview from "../models/Interview.js";

export const QUESTION_COUNT = 10;

// In-memory session cache for active interviews. State is mirrored into the
// Interview doc (session_state) after every turn, so a server restart can
// restore the loop via POST /api/interview/resume instead of losing it.
const sessions = new Map();

function generateSessionId() {
  return "session_" + Math.random().toString(36).substring(2, 15);
}

// Get an active session by id (memory only; DB restore goes through /resume)
export async function getSession(sessionId) {
  return sessions.get(sessionId) || null;
}

// Create an Interview doc (with its initial session_state) plus a memory session
export async function createSession({ cvData, role, level, userId, firstQuestion }) {
  const normalizedLevel = { Entry: "Junior", Mid: "Mid-level" }[level] || level || "Junior";

  const savedInterview = await Interview.create({
    user_id: userId,
    role,
    level: normalizedLevel,
    cv_json: cvData,
    session_state: {
      currentQuestion: firstQuestion,
      history: [],
      nextOrder: 1,
    },
  });

  const session = {
    id: generateSessionId(),
    interviewId: savedInterview._id,
    userId: String(userId),
    cvData,
    role,
    level: normalizedLevel,
    history: [],
    nextOrder: 1,
    currentQuestion: firstQuestion,
  };
  sessions.set(session.id, session);
  return session;
}

// Restore a session for an interview: reuse the live in-memory session when one
// exists (resume without restart), otherwise rebuild from the persisted state.
export async function restoreSession(interviewId) {
  for (const session of sessions.values()) {
    if (String(session.interviewId) === String(interviewId)) return session;
  }

  const interview = await Interview.findById(interviewId).lean();
  if (!interview || !interview.session_state) return null;

  const state = interview.session_state;
  const history = Array.isArray(state.history) ? state.history : [];
  const session = {
    id: generateSessionId(),
    interviewId: interview._id,
    userId: String(interview.user_id),
    cvData: interview.cv_json, // reuse cv_json; not duplicated in session_state
    role: interview.role,
    level: interview.level,
    history,
    nextOrder: state.nextOrder || history.length + 1,
    currentQuestion: state.currentQuestion || null,
  };
  sessions.set(session.id, session);
  return session;
}

async function saveSessionState(session) {
  await Interview.findByIdAndUpdate(session.interviewId, {
    session_state: {
      currentQuestion: session.currentQuestion,
      history: session.history,
      nextOrder: session.nextOrder,
    },
  });
}

// Persist a completed turn and advance the session to its next question
export async function addTurnToSession(session, { question, answer, evaluation, orderIndex }, nextQuestion) {
  session.history.push({ question, answer, evaluation, orderIndex });
  session.nextOrder = orderIndex + 1;
  session.currentQuestion = nextQuestion;
  await saveSessionState(session);
}

// Set the current question (used after a restore when it was left empty)
export async function setCurrentQuestion(session, question) {
  session.currentQuestion = question;
  await saveSessionState(session);
}

// Score averages are computed here in code, never by the LLM
export async function completeSession(session) {
  const evaluations = session.history.map((turn) => turn.evaluation);
  const average = (field) =>
    evaluations.reduce((sum, evaluation) => sum + (evaluation[field] || 0), 0) / evaluations.length;
  const averageScores = {
    technical_depth: Math.round(average("technical_depth") * 10) / 10,
    clarity: Math.round(average("clarity") * 10) / 10,
    relevance: Math.round(average("relevance") * 10) / 10,
  };
  const overallScoreOutOf10 =
    Math.round(((averageScores.technical_depth + averageScores.clarity + averageScores.relevance) / 3) * 2 * 10) / 10;

  const report = {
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

  await Interview.findByIdAndUpdate(session.interviewId, {
    final_score: report.overallScoreOutOf10,
    report_json: report,
    questionsAsked: session.history.length,
    session_state: null,
  });

  sessions.delete(session.id);
  return report;
}