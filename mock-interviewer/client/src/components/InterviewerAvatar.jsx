import { useEffect, useRef, useState } from "react";
import "./InterviewerAvatar.css";

const mouthImages = {
  closed: "/avatar/mouth-closed.png",
  small: "/avatar/mouth-small.png",
  medium: "/avatar/mouth-medium.png",
  wide: "/avatar/mouth-wide.png",
  o: "/avatar/mouth-o.png",
};

function getMouthForLoudness(loudness) {
  // Tune these RMS thresholds to the recording level of the TTS audio.
  if (loudness < 0.015) return "closed";
  if (loudness < 0.045) return "small";
  if (loudness < 0.085) return "medium";
  if (loudness < 0.14) return "o";
  return "wide";
}

function InterviewerAvatar({ state = "idle", audioUrl = null, onSpeechEnd, className = "" }) {
  const [mouth, setMouth] = useState("closed");
  const [eyesClosed, setEyesClosed] = useState(false);
  const [assetsMissing, setAssetsMissing] = useState(false);
  const [svgMissing, setSvgMissing] = useState(false);
  const [portraitMissing, setPortraitMissing] = useState(false);
  const [needsUserClick, setNeedsUserClick] = useState(false);
  const [audioError, setAudioError] = useState("");
  const svgRef = useRef(null);
  const audioRef = useRef(null);
  const audioContextRef = useRef(null);
  const playAudioRef = useRef(null);
  const frameRef = useRef(null);
  const onSpeechEndRef = useRef(onSpeechEnd);

  useEffect(() => {
    onSpeechEndRef.current = onSpeechEnd;
  }, [onSpeechEnd]);

  useEffect(() => {
    const svgRoot = svgRef.current?.contentDocument?.documentElement;
    svgRoot?.classList.toggle("talking", state === "speaking");
  }, [state, svgMissing]);

  useEffect(() => {
    if (state !== "idle") {
      setEyesClosed(false);
      return undefined;
    }

    let active = true;
    let blinkTimer;
    let reopenTimer;
    const scheduleBlink = () => {
      blinkTimer = window.setTimeout(() => {
        if (!active) return;
        setEyesClosed(true);
        reopenTimer = window.setTimeout(() => {
          if (!active) return;
          setEyesClosed(false);
          scheduleBlink();
        }, 150);
      }, 3000 + Math.random() * 3000);
    };

    scheduleBlink();
    return () => {
      active = false;
      window.clearTimeout(blinkTimer);
      window.clearTimeout(reopenTimer);
    };
  }, [state]);

  useEffect(() => {
    if (state !== "speaking" || !audioUrl) {
      setMouth("closed");
      setNeedsUserClick(false);
      setAudioError("");
      return undefined;
    }

    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      setAudioError("This browser does not support audio analysis.");
      return undefined;
    }

    const audio = new Audio();
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    audio.src = audioUrl;
    audioRef.current = audio;

    let audioContext;
    let animationFrame;
    let analyser;
    let waveform;
    const loudnessHistory = [];

    try {
      audioContext = new AudioContextConstructor();
      audioContextRef.current = audioContext;
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      waveform = new Uint8Array(analyser.fftSize);
      const source = audioContext.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(audioContext.destination);
    } catch (error) {
      setAudioError("Unable to initialize audio playback in this browser.");
      return () => {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        if (audioContext && audioContext.state !== "closed") {
          audioContext.close().catch(() => {});
        }
      };
    }

    const analyzeAudio = () => {
      if (!analyser || !waveform) return;
      analyser.getByteTimeDomainData(waveform);
      const rms = Math.sqrt(
        waveform.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0) /
          waveform.length
      );
      loudnessHistory.push(rms);
      if (loudnessHistory.length > 5) loudnessHistory.shift();
      const smoothedLoudness =
        loudnessHistory.reduce((sum, value) => sum + value, 0) / loudnessHistory.length;

      setMouth((currentMouth) => {
        const nextMouth = getMouthForLoudness(smoothedLoudness);
        return currentMouth === nextMouth ? currentMouth : nextMouth;
      });
      animationFrame = window.requestAnimationFrame(analyzeAudio);
      frameRef.current = animationFrame;
    };

    const playAudio = async (restart = false) => {
      try {
        await audioContext.resume();
        if (restart) audio.currentTime = 0;
        await audio.play();
        setNeedsUserClick(false);
        setAudioError("");
        window.cancelAnimationFrame(frameRef.current);
        analyzeAudio();
      } catch {
        setNeedsUserClick(true);
      }
    };

    audio.onended = () => {
      window.cancelAnimationFrame(animationFrame);
      frameRef.current = null;
      setMouth("closed");
      setNeedsUserClick(false);
      onSpeechEndRef.current?.();
    };
    audio.onerror = () => {
      setAudioError("Audio could not be played. Check the audio URL or choose another file.");
    };
    audio.onplay = () => setNeedsUserClick(false);

    playAudioRef.current = playAudio;
    playAudio();

    return () => {
      audio.onended = null;
      audio.onerror = null;
      audio.onplay = null;
      window.cancelAnimationFrame(animationFrame);
      if (frameRef.current === animationFrame) frameRef.current = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
      audioContextRef.current = null;
      playAudioRef.current = null;
      if (audioContext.state !== "closed") audioContext.close().catch(() => {});
    };
  }, [audioUrl, state]);

  useEffect(() => () => {
    window.cancelAnimationFrame(frameRef.current);
    audioRef.current?.pause();
    if (audioContextRef.current?.state !== "closed") {
      audioContextRef.current?.close().catch(() => {});
    }
  }, []);

  async function resumeAudioFromClick() {
    await playAudioRef.current?.(true);
  }

  return (
    <div className={`interviewer-avatar-wrap ${className}`}>
      <div
        className={`interviewer-avatar interviewer-avatar--${state} ${
          assetsMissing ? "interviewer-avatar--portrait" : ""
        }`}
        role="img"
        aria-label={`AI interviewer, ${state}`}
      >
        {assetsMissing ? (
          svgMissing ? (
            portraitMissing ? (
              <div className="interviewer-avatar-fallback">
                <span aria-hidden="true">AI</span>
                <small>Avatar image could not be loaded.</small>
              </div>
            ) : (
              <div className="interviewer-avatar-head">
                <img
                  className="interviewer-avatar-portrait"
                  src="/avatar/interview.png"
                  alt=""
                  onError={() => setPortraitMissing(true)}
                />
              </div>
            )
          ) : (
            <div className="interviewer-avatar-head">
              <object
                ref={svgRef}
                className="interviewer-avatar-svg"
                data="/avatar/interviewer_mouth_animation.svg"
                type="image/svg+xml"
                aria-label={`AI interviewer, ${state}`}
                onLoad={() => {
                  const svgRoot = svgRef.current?.contentDocument?.documentElement;
                  svgRoot?.classList.toggle("talking", state === "speaking");
                }}
                onError={() => setSvgMissing(true)}
              />
            </div>
          )
        ) : (
          <>
            <div className="interviewer-avatar-head">
              <img
                className="interviewer-avatar-layer interviewer-avatar-body"
                src="/avatar/body.png"
                alt=""
                onError={() => setAssetsMissing(true)}
              />
              <img
                className={`interviewer-avatar-layer interviewer-avatar-eyes ${
                  eyesClosed ? "interviewer-avatar-eyes--closed" : ""
                }`}
                src={eyesClosed ? "/avatar/eyes-closed.png" : "/avatar/eyes-open.png"}
                alt=""
                onError={() => setAssetsMissing(true)}
              />
              <img
                className="interviewer-avatar-layer interviewer-avatar-mouth"
                src={mouthImages[mouth]}
                alt=""
                onError={() => setAssetsMissing(true)}
              />
            </div>
          </>
        )}
      </div>
      {audioError && <p className="interviewer-avatar-message" role="alert">{audioError}</p>}
      {state === "speaking" && audioUrl && (
        <button
          type="button"
          className="interviewer-avatar-play"
          onClick={resumeAudioFromClick}
        >
          {needsUserClick ? "Click to play speech" : "Play / replay speech"}
        </button>
      )}
    </div>
  );
}

export default InterviewerAvatar;
