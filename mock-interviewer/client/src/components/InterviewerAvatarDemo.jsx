import { useEffect, useState } from "react";
import InterviewerAvatar from "./InterviewerAvatar";

const avatarStates = ["idle", "thinking", "speaking", "listening"];

function InterviewerAvatarDemo() {
  const [state, setState] = useState("idle");
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioName, setAudioName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (audioUrl?.startsWith("blob:")) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  function handleAudioChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      setError("Choose a valid audio file.");
      event.target.value = "";
      return;
    }

    setError("");
    setAudioUrl(URL.createObjectURL(file));
    setAudioName(file.name);
    setState("speaking");
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 p-6">
      <header className="text-center">
        <h1 className="text-2xl font-bold text-gray-900">Interviewer avatar demo</h1>
        <p className="mt-2 text-sm text-gray-600">
          Switch expressions or choose an audio file to preview lip-sync.
        </p>
      </header>

      <InterviewerAvatar
        state={state}
        audioUrl={audioUrl}
        onSpeechEnd={() => setState("idle")}
      />

      <div className="flex flex-wrap justify-center gap-2" aria-label="Avatar states">
        {avatarStates.map((avatarState) => (
          <button
            key={avatarState}
            type="button"
            aria-pressed={state === avatarState}
            onClick={() => setState(avatarState)}
            className={`rounded-md px-4 py-2 text-sm font-medium capitalize ${
              state === avatarState
                ? "bg-blue-600 text-white"
                : "bg-gray-200 text-gray-800 hover:bg-gray-300"
            }`}
          >
            {avatarState}
          </button>
        ))}
      </div>

      <label className="flex flex-col items-center gap-2 text-sm font-medium text-gray-700">
        Choose a sample audio file
        <input
          type="file"
          accept="audio/*"
          onChange={handleAudioChange}
          className="max-w-full text-sm"
        />
      </label>
      {audioName && <p className="text-sm text-gray-500">Selected: {audioName}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {state === "speaking" && audioUrl && (
        <p className="text-center text-sm text-gray-600">
          If autoplay is blocked, click <strong>Play speech</strong> under the avatar.
        </p>
      )}
    </main>
  );
}

export default InterviewerAvatarDemo;
