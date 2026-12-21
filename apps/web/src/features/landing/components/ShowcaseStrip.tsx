import { ArrowDown } from "lucide-react";
import { CategoryRail, PreviewRing } from "../orbit";
import { PromptComposer } from "./PromptComposer";

export function ShowcaseStrip({ onSubmit }: { onSubmit: () => void }) {
  return (
    <section id="top" aria-label="Website builder" data-showcase="">
      <div data-stage="">
        <PreviewRing />
        <CategoryRail />
        <PromptComposer onSubmit={onSubmit} />
      </div>
      <div data-caption="">
        <h1>Your idea,<br /><span>live on the web.</span></h1>
        <a href="#workspace" className="flex items-center gap-2 text-xs font-semibold tracking-tight uppercase">
          View projects <ArrowDown size={15} />
        </a>
      </div>
    </section>
  );
}
