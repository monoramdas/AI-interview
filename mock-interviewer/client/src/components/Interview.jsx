import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import Avatar from "./Avatar";

function Interview({ onFinish, onGoToReport }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { search } = new URLSearchParams(location.search);

  // Session state - in a full implementation this would come from the server
  const [sessionId, setSessionId] = useState(search.sessionId || "");
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [turn, setTurn] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [interviewDone, setInterviewDone] = useState(false);
  const [showReport, setShowReport] = useState(false);

  // Initialize interview - called from upload or direct URL
  useEffect(() => {
    if (search.sessionId) {
      // Rehydrate session - for Phase 1 we just start fresh
      setTurn(1);
      setCurrentQuestion(generateFirstQuestion());
      setSessionId(search.sessionId);
    }
  }, [search.sessionId]);

  function generateFirstQuestion() {
    return `Welcome! I'll be interviewing you today for a ${search.role || "Backend Engineer"} position
      at the ${search.level || "Junior"} level. To get us started, could you tell me
      about your most relevant project experience?`;
  }

  // Fetch next question from server
  async function fetchNextQuestion() {
    if (!sessionId) return;

    setIsLoading(true);
    try {
      const response = await fetch("/api/interview/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId,
          answer: answer.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to process answer");
      }

      // Update state based on response
      if (data.done) {
        setInterviewDone(true);
        setShowReport(true);
        onFinish(data.report);
        return;
      }

      setCurrentQuestion(data.nextQuestion || "Thank you. Please continue.");
      setTurn((prev) => prev + 1);
      setEvaluation(data.evaluation);
      setAnswer(""); // Clear the input
    } catch (err) {
      console.error("Answer processing error:", err);
    } finally {
      setIsLoading(false);
    }
  }

  // Handle answer submission
  function handleSubmit() {
    const trimmed = answer.trim();
    if (!trimmed) return;

    setEvaluation(null); // Reset while waiting for server

    // Immediately show heuristic evaluation (Phase 1 fallback)
    const heuristicEval = evaluateAnswerHeuristic(trimmed);

    // Send to server for LLM evaluation
    fetchNextQuestion();

    // Also update local state with heuristic evaluation for immediate feedback
    setEvaluation(heuristicEval);
  }

  function evaluateAnswerHeuristic(answer) {
    const answerLower = answer.toLowerCase();
    const answerLength = answerLower.length;

    let technicalDepth = 3;
    let clarity = 3;
    let relevance = 3;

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

    return {
      technical_depth: technicalDepth,
      clarity: clarity,
      relevance: relevance,
      feedback: `Answer: ${answerLength} chars. Depth: ${technicalDepth}, Clarity: ${clarity}.`,
    };
  }

  // Generate a question for the given turn number
  function generateQuestionForTurn(order) {
    const questions = [
      "Tell me about yourself and your background relevant to this role.",
      "Describe your most significant project experience. What was your role and what technologies did you use?",
      "What are the key challenges you faced in your previous role, and how did you overcome them?",
      "Can you walk me through your approach to solving a technical problem?",
      "How do you stay current with new technologies and trends in your field?",
      "Do you have any questions for me about the role or company?",
    ];

    if (order >= 1 && order <= questions.length) {
      return questions[order - 1];
    }
    return "Thank you for your time. Is there anything else you'd like to discuss?";
  }

  // Generate first question
  useEffect(() => {
    setCurrentQuestion(generateFirstQuestion());
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header with turn counter */}
      <header className="bg-white border-b border-gray-200 p-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar isActive={isLoading} />
            <div>
              <h2 className="text-xl font-semibold">Interview in Progress</h2>
              <p className="text-gray-500 text-sm">
                Question {turn} of 6
              </p>
            </div>
          </div>
          <button
            onClick={onGoToReport}
            disabled={turn < 6 || isLoading}
            className="hidden sm:flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-md text-sm text-gray-600 hover:bg-gray-200"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17 7V5c0-1-1-2-2-2h-4c-1 0-2 1-2 2v2h2v-2zm2 12l-5-5 1.4-1.4L21 13l-4.6 4.6z" />
            </svg>
            Go to Report
          </button>
        </div>
      </header>

      {/* Main interview content */}
      <main className="flex-1 p-4 overflow-y-auto">
        {interviewDone && showReport ? null : (
          <div className="max-w-2xl mx-auto">
            {/* Question display */}
            <div className="mb-6 p-4 bg-white rounded-lg shadow-sm border border-gray-200">
              <p className="text-lg leading-relaxed">
                {currentQuestion}
              </p>
            </div>

            {/* Answer input area */}
            <div className="mb-6">
              <label className="block text-gray-700 font-medium mb-2">
                Your answer:
              </label>
              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={3}
                placeholder="Type your answer here..."
                className={`w-full px-4 py-3 rounded-md border-gray-300 focus:border-primary-500 focus:ring-primary-500 resize-sm
                           transition-colors
                           ${isLoading ? "pointer-events:none opacity:0.5" : ""}`}
                disabled={isLoading}
                aria-label="Your answer"
              ></textarea>
              {isLoading && (
                <p className="mt-2 text-sm text-gray-500">Evaluating your answer...</p>
              )}
            </div>

            {/* Evaluation feedback (shown after server responds) */}
            {evaluation && !isLoading && (
              <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-sm font-medium">Evaluation:</p>
                <p className="text-sm text-gray-600 mt-1">
                  {evaluation.feedback}
                </p>
                <div className="mt-2">
                  <div className="text-xs text-gray-500">Technical Depth: {evaluation.technical_depth}/5</div>
                  <div className="text-xs text-gray-500 mt-1">Clarity: {evaluation.clarity}/5</div>
                  <div className="text-xs text-gray-500 mt-1">Relevance: {evaluation.relevance}/5</div>
                </div>
              </div>
            )}

            {/* Submit button */}
            <button
              onClick={handleSubmit}
              disabled={isLoading || !answer.trim()}
              className="w-full py-3 px-4 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 transition-colors disabled:opacity-50"
            >
              {isLoading ? "Submitting..." : "Submit Answer"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default Interview;