import { useState } from "react";
import { PromptBox, saveDraft, usePromptBox } from "@/features/dashboard/home";
import { QUICK_PROMPTS } from "../data/content";

export function PromptComposer({ onSubmit }: { onSubmit: () => void }) {
  const box = usePromptBox();
  const [isOpen, setOpen] = useState(false);
  const [error, setError] = useState("");
  function submit() {
    if (!saveDraft(box.description.trim(), box.mode.label)) {
      setError("Enable session storage to keep your prompt through sign-in.");
      return;
    }
    setOpen(false);
    onSubmit();
  }
  return (
    <div data-landing-prompt onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
      <PromptBox isModeFixed box={box} onSubmit={submit} toolsLabel="Show prompt ideas"
        onTools={() => setOpen(!isOpen)} error={error} />
      {isOpen && (
        <div className="absolute top-full left-2 z-10 mt-2 grid rounded-2xl border border-zinc-200 bg-stone-100 p-2 text-sm shadow-lg">
          {QUICK_PROMPTS.map((idea) => (
            <button key={idea.label} type="button" className="rounded-lg px-4 py-2 text-left hover:bg-sky-50"
              onClick={() => { box.choose(idea.prompt); setOpen(false); }}>
              {idea.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
