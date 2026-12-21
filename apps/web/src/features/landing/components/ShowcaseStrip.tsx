import { useState } from "react";
import { ArrowDown, Pause, Play } from "lucide-react";
import { CategoryRail, PreviewRing } from "../orbit";
import { PromptComposer } from "./PromptComposer";

export function ShowcaseStrip({ onSubmit }: { onSubmit: () => void }) {
  const [isPaused, setPaused] = useState(false);
  const Icon = isPaused ? Play : Pause;
  return (
    <section id="top" aria-label="Website builder" data-showcase="">
      <div data-stage="">
        <PreviewRing isPaused={isPaused} />
        <CategoryRail isPaused={isPaused} />
        <PromptComposer onSubmit={onSubmit} />
      </div>
      <div data-caption="">
        <h1>Your idea,<br /><span>live on the web.</span></h1>
        <div className="flex items-center gap-5">
          <button type="button" onClick={() => setPaused(!isPaused)}
            aria-label={isPaused ? "Play website previews" : "Pause website previews"}
            className="grid size-10 cursor-pointer place-items-center rounded-full border border-zinc-200 hover:bg-zinc-100 motion-reduce:hidden">
            <Icon size={14} fill="currentColor" />
          </button>
          <a href="#workspace" className="flex items-center gap-2 text-xs font-semibold tracking-tight uppercase">
            View projects <ArrowDown size={15} />
          </a>
        </div>
      </div>
    </section>
  );
}
