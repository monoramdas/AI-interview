import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Mic, MicOff, Volume2 } from "lucide-react";
import InterviewerAvatar from "./InterviewerAvatar";

const MIN_ANSWERS_BEFORE_FINISH = 2;

function Interview({ onFinish, onGoToReport }) {
  const location = useLocation();
  const search = location.state || {};

  const [sessionId, setSessionId] = useState(search?.sessionId || "");
  const [currentQuestion, setCurrentQuestion] = useState(search?.firstQuestion || "");
  const [answer, setAnswer] = useState("");
  const [turn, setTurn] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [interviewDone, setInterviewDone] = useState(false);
  const [error, setError] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [isSpeechLoading, setIsSpeechLoading] = useState(false);
  const [speechRetry, setSpeechRetry] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const questionAudioRef = useRef(null);
  const questionAudioUrlRef = useRef("");
  const recognitionRef = useRef(null);
  const shouldKeepListeningRef = useRef(false);
  const recognitionRestartRef = useRef(null);
  const avatarState = isLoading ? "thinking" : isListening ? "listening" : isSpeaking ? "speaking" : "idle";
  const avatarStatus = {
    idle: "Ready for your answer",
    thinking: "Evaluating your answer…",
    speaking: "Interviewer is speaking",
    listening: "Listening to your answer",
  }[avatarState];

  useEffect(() => {
    if (!currentQuestion) return undefined;
    let active = true;
    const abortController = new AbortController();
    setIsSpeechLoading(true);
    setIsSpeaking(false);
    setSpeechError("");

    async function synthesizeAndPlayQuestion() {
      try {
        const response = await fetch("/api/interview/speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: currentQuestion }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.error || "Unable to generate interviewer speech.");
        }

        const audioBlob = await response.blob();
        if (!active) return;

        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audio.preload = "auto";
        audio.onplay = () => {
          if (!active) return;
          setSpeechError("");
          setIsSpeaking(true);
        };
        audio.onended = () => {
          if (active) setIsSpeaking(false);
        };
        audio.onerror = () => {
          if (!active) return;
          setIsSpeaking(false);
          setSpeechError("Edge TTS audio could not be played. Click “Speak question” to retry.");
        };
        questionAudioRef.current = audio;
        questionAudioUrlRef.current = audioUrl;

        try {
          await audio.play();
        } catch (playError) {
          if (!active) return;
          setIsSpeaking(false);
          if (playError.name === "NotAllowedError") {
            setSpeechError("The browser blocked automatic playback. Click “Speak question” to hear it.");
          } else {
            throw playError;
          }
        }
      } catch (speechRequestError) {
        if (!active) return;
        setIsSpeaking(false);
        setSpeechError(speechRequestError.message || "Unable to generate interviewer speech.");
      } finally {
        if (active) setIsSpeechLoading(false);
      }
    }

    synthesizeAndPlayQuestion();

    return () => {
      active = false;
      abortController.abort();
      const audio = questionAudioRef.current;
      if (audio) {
        audio.onplay = null;
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        questionAudioRef.current = null;
      }
      if (questionAudioUrlRef.current) {
        URL.revokeObjectURL(questionAudioUrlRef.current);
        questionAudioUrlRef.current = "";
      }
    };
  }, [currentQuestion, speechRetry]);

  useEffect(() => () => {
    shouldKeepListeningRef.current = false;
    clearTimeout(recognitionRestartRef.current);
    recognitionRef.current?.stop();
  }, []);

  useEffect(() => {
    if (!search.sessionId || !search.firstQuestion) {
      setError("Interview session is missing. Please upload your CV and start again.");
      return;
    }
    setSessionId(search.sessionId);
    setCurrentQuestion(search.firstQuestion);
    setTurn(1);
    setError("");
  }, [search.sessionId, search.firstQuestion]);

  async function fetchNextQuestion() {
    if (!sessionId) return;

    setIsLoading(true);
    setError("");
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
        setEvaluation(data.evaluation);
        setInterviewDone(true);
        onFinish(data.report);
        return;
      }

      setCurrentQuestion(data.nextQuestion);
      setTurn(data.orderIndex);
      setEvaluation(data.evaluation);
      setAnswer(""); // Clear the input
    } catch (err) {
      console.error("Answer processing error:", err);
      setError(err.message || "Unable to process your answer. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit() {
    const trimmed = answer.trim();
    if (!trimmed || isLoading || isListening || interviewDone) return;
    stopQuestionAudio();
    setEvaluation(null);
    fetchNextQuestion();
  }

  async function handleFinishEarly() {
    if (isLoading || isListening || interviewDone || turn <= MIN_ANSWERS_BEFORE_FINISH) return;

    stopQuestionAudio();
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch("/api/interview/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to finish the interview");
      }

      setInterviewDone(true);
      onFinish(data.report);
    } catch (err) {
      console.error("Early interview finish error:", err);
      setError(err.message || "Unable to finish the interview. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function toggleListening() {
    if (isListening) {
      shouldKeepListeningRef.current = false;
      clearTimeout(recognitionRestartRef.current);
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser. You can type your answer instead.");
      return;
    }

    const recognition = new SpeechRecognition();
    stopQuestionAudio();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .map((result) => result[0].transcript)
        .join(" ")
        .trim();
      if (transcript) {
        setAnswer((previousAnswer) =>
          previousAnswer ? `${previousAnswer.trim()} ${transcript}` : transcript
        );
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "no-speech") return;

      shouldKeepListeningRef.current = false;
      setIsListening(false);
      setError(
        event.error === "not-allowed"
          ? "Microphone access was denied. Allow microphone access in your browser settings."
          : event.error === "audio-capture"
            ? "No microphone was found. Check your microphone connection and try again."
            : "Speech recognition stopped. Please try again or type your answer."
      );
    };
    recognition.onend = () => {
      if (!shouldKeepListeningRef.current) {
        setIsListening(false);
        return;
      }

      recognitionRestartRef.current = setTimeout(() => {
        if (!shouldKeepListeningRef.current) return;
        try {
          recognition.start();
        } catch {
          shouldKeepListeningRef.current = false;
          setIsListening(false);
          setError("Speech recognition stopped. Please start recording again.");
        }
      }, 250);
    };

    recognitionRef.current = recognition;
    shouldKeepListeningRef.current = true;
    setError("");
    try {
      recognition.start();
      setIsListening(true);
    } catch (recognitionError) {
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      setError("Could not start speech recognition. Please try again.");
    }
  }

  function replayQuestion() {
    if (!currentQuestion || isSpeechLoading) {
      return;
    }

    const audio = questionAudioRef.current;
    if (!audio) {
      setSpeechRetry((retry) => retry + 1);
      return;
    }

    audio.currentTime = 0;
    audio.play().catch((playError) => {
      setIsSpeaking(false);
      setSpeechError(
        playError.name === "NotAllowedError"
          ? "The browser blocked playback. Click “Speak question” to try again."
          : "Edge TTS playback failed. Please try again."
      );
    });
  }

  function stopQuestionAudio() {
    if (questionAudioRef.current && !questionAudioRef.current.paused) {
      questionAudioRef.current.pause();
      setIsSpeaking(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header with turn counter */}
      <header className="bg-white border-b border-gray-200 p-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <div>
              <h2 className="text-xl font-semibold">Interview in Progress</h2>
              <p className="text-gray-500 text-sm">
                Question {turn} of 10
              </p>
            </div>
          </div>
          <button
            onClick={onGoToReport}
          disabled={!interviewDone || isLoading}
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
        {!sessionId ? null : (
          <div className="max-w-4xl mx-auto">
            {/* Question display */}
            {error && (
              <p role="alert" className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <div className="mb-6 grid items-center gap-5 md:grid-cols-[minmax(200px,280px)_1fr]">
              <div className="mx-auto w-full max-w-[260px]">
                <InterviewerAvatar state={avatarState} />
                <p className="mt-2 text-center text-sm text-gray-500" aria-live="polite">
                  {avatarStatus}
                </p>
              </div>
              <div className="flex items-start justify-between gap-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm md:p-6">
                <p className="text-lg leading-relaxed">{currentQuestion}</p>
                <button
                  type="button"
                  onClick={replayQuestion}
                  disabled={isSpeechLoading || !currentQuestion}
                  aria-label={isSpeechLoading ? "Loading question audio" : isSpeaking ? "Replay question" : "Speak question"}
                  title={isSpeechLoading ? "Loading question audio" : isSpeaking ? "Replay question" : "Speak question"}
                  className="inline-flex shrink-0 items-center gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
                >
                  <Volume2 size={20} />
                  <span>{isSpeechLoading ? "Loading voice…" : isSpeaking ? "Replay" : "Speak question"}</span>
                </button>
              </div>
              {speechError && (
                <p role="status" className="mt-2 text-sm text-amber-700 md:col-start-2">
                  {speechError}
                </p>
              )}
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
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={isLoading || interviewDone}
                  aria-pressed={isListening}
                  className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                    isListening ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                  {isListening ? "Stop recording" : "Speak answer"}
                </button>
                <span aria-live="polite" className="text-sm text-gray-500">
                  {isListening
                    ? "Listening…"
                    : isSpeaking
                      ? "Interviewer is speaking…"
                      : "You can edit your answer before submitting."}
                </span>
              </div>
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
              disabled={isLoading || isListening || interviewDone || !answer.trim()}
              // className="w-full py-3 px-4 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 transition-colors disabled:opacity-50"
            >
              {isLoading ? "Submitting..." : "Submit Answer"}
            </button>
            {turn > MIN_ANSWERS_BEFORE_FINISH && !interviewDone && (
              <button
                type="button"
                onClick={handleFinishEarly}
                disabled={isLoading || isListening}
                className="ml-3 rounded-md bg-gray-200 px-4 py-2 font-medium text-gray-700 hover:bg-gray-300 disabled:opacity-50"
              >
                Finish interview and view report
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default Interview;