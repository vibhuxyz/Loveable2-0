import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

interface Recognition {
  start(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
}

type SpeechSupport = {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

function release(recognition: Recognition) {
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  recognition.abort();
}

export function Dictation({ append }: { append: (text: string) => void }) {
  const browser = globalThis as SpeechSupport;
  const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const active = useRef<Recognition | null>(null);
  const [state, setState] = useState<"idle" | "listening" | "error">("idle");
  useEffect(() => () => {
    if (active.current) release(active.current);
  }, []);
  if (!Speech) return null;

  function toggle() {
    if (active.current) {
      release(active.current);
      active.current = null;
      setState("idle");
      return;
    }
    if (!Speech) return;
    const speech = new Speech();
    speech.onresult = ({ results }) => append(results[0]?.[0]?.transcript ?? "");
    speech.onerror = () => setState("error");
    speech.onend = () => {
      active.current = null;
      setState((current) => current === "error" ? current : "idle");
    };
    active.current = speech;
    setState("listening");
    speech.start();
  }

  return (
    <>
      {state === "error" && <span role="alert" className="text-xs text-red-700">Voice input unavailable</span>}
      <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-zinc-100"
        aria-label={state === "listening" ? "Stop dictation" : "Dictate your prompt"} onClick={toggle}>
        {state === "listening" ? <Square size={15} /> : <Mic size={17} />}
      </button>
    </>
  );
}
