import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Mic } from "lucide-react";
import InterviewerAvatar from "../components/InterviewerAvatar";
import { authFetch } from "../utils/auth";

const MIN_ANSWERS_BEFORE_FINISH = 2;

function Interview({ onFinish }) {
  const location = useLocation();
  const search = location.state || {};

  const [sessionId, setSessionId] = useState(search?.sessionId || "");
  const [currentQuestion, setCurrentQuestion] = useState(search?.firstQuestion || "");
  const [answer, setAnswer] = useState("");
  const [turn, setTurn] = useState(search?.turn || 1);
  const [isLoading, setIsLoading] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [interviewDone, setInterviewDone] = useState(false);
  const [error, setError] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [isSpeechLoading, setIsSpeechLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isFinishingAnswer, setIsFinishingAnswer] = useState(false);
  const [answerFinished, setAnswerFinished] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraRetry, setCameraRetry] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const questionAudioRef = useRef(null);
  const questionAudioUrlRef = useRef("");
  const cameraRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const recognitionRef = useRef(null);
  const shouldKeepListeningRef = useRef(false);
  const finishRequestedRef = useRef(false);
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
        const response = await authFetch("/api/interview/speech", {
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
          if (!active) return;
          setIsSpeaking(false);
          startListening();
        };
        audio.onerror = () => {
          if (!active) return;
          setIsSpeaking(false);
          setSpeechError("Interviewer audio could not be played. Check your browser audio settings.");
        };
        questionAudioRef.current = audio;
        questionAudioUrlRef.current = audioUrl;

        try {
          await audio.play();
        } catch (playError) {
          if (!active) return;
          setIsSpeaking(false);
          if (playError.name === "NotAllowedError") {
            setSpeechError("The browser blocked automatic interviewer audio. Check your browser audio settings.");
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
  }, [currentQuestion]);

  useEffect(() => {
    if (!sessionId) return undefined;

    let active = true;
    let stream;
    setCameraLoading(true);
    setCameraError("");
    setCameraReady(false);

    async function requestCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera access requires a supported browser and a secure connection.");
        }

        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        cameraStreamRef.current = stream;
        if (cameraRef.current) cameraRef.current.srcObject = stream;
        setCameraReady(true);
      } catch (cameraRequestError) {
        if (!active) return;
        setCameraError(
          cameraRequestError.name === "NotAllowedError" || cameraRequestError.name === "SecurityError"
            ? "Camera access was denied. Allow camera access to show your preview."
            : cameraRequestError.name === "NotFoundError"
              ? "No camera was found. Connect a camera and try again."
              : cameraRequestError.message || "Unable to start the camera."
        );
      } finally {
        if (active) setCameraLoading(false);
      }
    }

    requestCamera();
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
      if (cameraStreamRef.current === stream) cameraStreamRef.current = null;
      if (cameraRef.current) cameraRef.current.srcObject = null;
    };
  }, [sessionId, cameraRetry]);

  useEffect(() => {
    if (cameraReady && cameraRef.current && cameraStreamRef.current) {
      cameraRef.current.srcObject = cameraStreamRef.current;
    }
  }, [cameraReady]);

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
    setTurn(search.turn || 1);
    setError("");
  }, [search.sessionId, search.firstQuestion]);

  async function fetchNextQuestion() {
    if (!sessionId) return;

    setIsLoading(true);
    setError("");
    try {
      const response = await authFetch("/api/interview/answer", {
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
      setIsFinishingAnswer(false);
      setAnswerFinished(false);
    } catch (err) {
      console.error("Answer processing error:", err);
      setError(err.message || "Unable to process your answer. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit() {
    const trimmed = answer.trim();
    if (!trimmed || !answerFinished || isLoading || isListening || interviewDone) return;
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
      const response = await authFetch("/api/interview/finish", {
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

  function startListening() {
    if (shouldKeepListeningRef.current || interviewDone || answerFinished) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser.");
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
            : "Speech recognition stopped. Try starting your answer again."
      );
    };
    recognition.onend = () => {
      if (!shouldKeepListeningRef.current) {
        setIsListening(false);
        if (finishRequestedRef.current) {
          finishRequestedRef.current = false;
          setIsFinishingAnswer(false);
          setAnswerFinished(true);
        }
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
    finishRequestedRef.current = false;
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

  function finishAnswer() {
    if (!isListening || !answer.trim() || isLoading || interviewDone) return;
    finishRequestedRef.current = true;
    shouldKeepListeningRef.current = false;
    clearTimeout(recognitionRestartRef.current);
    recognitionRef.current?.stop();
    setIsListening(false);
    setIsFinishingAnswer(true);
  }

  function stopQuestionAudio() {
    if (questionAudioRef.current && !questionAudioRef.current.paused) {
      questionAudioRef.current.pause();
      setIsSpeaking(false);
    }
  }

  return (
    <div className="interview-screen">
      <InterviewerAvatar state={avatarState} className="interviewer-avatar-wrap--interview" />

      <div className="interview-overlay">
        {!sessionId ? null : (
          <>
            {error && (
              <p role="alert" className="interview-page-error">
                {error}
              </p>
            )}

            <div className="interview-camera-tile">
              {cameraReady ? (
                <video
                  ref={cameraRef}
                  className="interview-camera-video"
                  autoPlay
                  playsInline
                  muted
                  aria-label="Your local camera preview"
                />
              ) : (
                <div className="interview-camera-message">
                  <span title={cameraError}>
                    {cameraLoading ? "Starting camera…" : cameraError ? "Camera unavailable" : "Camera preview unavailable"}
                  </span>
                  {!cameraLoading && cameraError && (
                    <button
                      type="button"
                      onClick={() => setCameraRetry((retry) => retry + 1)}
                      className="interview-camera-retry"
                    >
                      Retry camera access
                    </button>
                  )}
                </div>
              )}
              {cameraReady && <span className="interview-camera-label">Your camera · local preview</span>}
            </div>

            <section className="interview-question-overlay" aria-live="polite">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-blue-200">
                Question {turn} of 10
              </p>
              <h3 className="line-clamp-4 text-sm font-semibold leading-snug text-white sm:text-sm">
                {currentQuestion}
              </h3>
              {evaluation && !isLoading && (
                <p className="mt-2 line-clamp-2 text-xs text-white/80 sm:text-sm">
                  Feedback: {evaluation.feedback}
                </p>
              )}
              {speechError && (
                <p role="status" className="mt-2 text-xs text-amber-200 sm:text-sm">
                  {speechError}
                </p>
              )}
            </section>

            <div className="interview-controls-overlay">
              {answerFinished ? (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isLoading || interviewDone || !answer.trim()}
                  className="rounded-md bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isLoading ? "Processing…" : "Next"}
                </button>
              ) : isFinishingAnswer ? (
                <button
                  type="button"
                  disabled
                  className="rounded-md bg-emerald-600 px-4 py-3 text-sm font-semibold text-white opacity-70"
                >
                  Finishing answer…
                </button>
              ) : isListening ? (
                <button
                  type="button"
                  onClick={finishAnswer}
                  disabled={!answer.trim() || isLoading || interviewDone}
                  className="rounded-md bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Finish answer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startListening}
                  disabled={isLoading || interviewDone}
                  className="rounded-md bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {answer ? "Continue speaking" : "Start speaking"}
                </button>
              )}
              {turn > MIN_ANSWERS_BEFORE_FINISH && !interviewDone && (
                <button
                  type="button"
                  onClick={handleFinishEarly}
                  disabled={isLoading || isListening}
                  className="rounded-md bg-white/20 px-4 py-3 text-sm font-semibold text-white hover:bg-white/30 disabled:opacity-50"
                >
                  Finish interview
                </button>
              )}
              <span className="w-full text-center text-xs text-white drop-shadow sm:w-auto">
                {isListening
                  ? "Listening…"
                  : answerFinished
                    ? "Answer complete"
                    : isSpeaking
                      ? "Interviewer is speaking"
                      : isSpeechLoading
                        ? "Preparing question…"
                        : "Speak when the question finishes"}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Interview;