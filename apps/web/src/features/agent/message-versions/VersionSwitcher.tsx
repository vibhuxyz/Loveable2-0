import { ChevronLeft, ChevronRight } from "lucide-react";
import type { VersionInfo } from "./apply-version-view";

const ARROW_CLASS =
  "grid size-5 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-muted";

export function VersionSwitcher({ info, onSelect }: { info: VersionInfo; onSelect: (seq: number) => void }) {
  const { previousSeq, nextSeq } = info;
  return (
    <div className="flex items-center gap-0.5 text-[11px] font-medium text-muted" role="group" aria-label="Message versions">
      <button type="button" aria-label="Previous version" disabled={previousSeq === null} onClick={() => previousSeq !== null && onSelect(previousSeq)} className={ARROW_CLASS}>
        <ChevronLeft className="size-3.5" />
      </button>
      <span className="min-w-8 text-center tabular-nums">{info.index + 1} / {info.count}</span>
      <button type="button" aria-label="Next version" disabled={nextSeq === null} onClick={() => nextSeq !== null && onSelect(nextSeq)} className={ARROW_CLASS}>
        <ChevronRight className="size-3.5" />
      </button>
    </div>
  );
}
