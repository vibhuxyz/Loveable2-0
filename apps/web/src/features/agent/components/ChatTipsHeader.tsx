import { useState, useEffect } from "react";
import { Sparkles, ChevronDown, Square } from "lucide-react";
import type { PromptQuality } from "../utils/evaluatePrompt";

interface TipItem {
  prefix: string;
  highlight: string;
  suffix: string;
  color: string;
}

const HIGHLIGHTED_TIPS: TipItem[] = [
  {
    prefix: "Tip: Press ",
    highlight: "Enter",
    suffix: " to send, Shift + Enter for new line",
    color: "text-lime",
  },
  {
    prefix: "Tip: Click ",
    highlight: "✨ Enhance",
    suffix: " to improve your request",
    color: "text-lime",
  },
  {
    prefix: "Tip: Be specific with ",
    highlight: "colors and layout",
    suffix: " for best output",
    color: "text-cyan-400",
  },
  {
    prefix: "Tip: Ask AI to ",
    highlight: "simplify a page",
    suffix: " or add interactive animations",
    color: "text-blue-700",
  },
  {
    prefix: "Tip: Request ",
    highlight: "a contact form",
    suffix: " with a thank-you message",
    color: "text-amber-400",
  },
];

function StopEnhanceButton({ onStop }: { onStop?: () => void }) {
  return (
    <button
      type="button"
      onClick={onStop}
      title="Stop enhancing and keep your prompt"
      aria-label="Stop enhancing prompt"
      className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-lime/50 bg-lime/15 px-2.5 py-1 text-[11px] font-semibold text-lime transition-all hover:bg-lime/25 active:scale-95"
    >
      <Sparkles className="size-3.5 animate-spin" />
      <span>Enhancing…</span>
      <Square className="size-3 fill-current" />
      <span>Stop</span>
    </button>
  );
}

export function ChatTipsHeader({
  onEnhanceSpec,
  onStopEnhance,
  isEnhancing,
  hasInput,
  quality,
}: {
  onEnhanceSpec?: () => void;
  onStopEnhance?: () => void;
  isEnhancing?: boolean;
  hasInput?: boolean;
  quality?: PromptQuality;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % HIGHLIGHTED_TIPS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = HIGHLIGHTED_TIPS[index];
  if (!current) return null;
  const isEnhancementNeeded = quality === "needs_detail" && Boolean(hasInput);

  return (
    <div className="flex items-center justify-between border-b border-border-soft/60 pb-2 text-xs">
      {/* Left cycling tip */}
      <button
        type="button"
        onClick={() => setIndex((i) => (i + 1) % HIGHLIGHTED_TIPS.length)}
        title="Click to cycle next tip"
        className="group flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-muted transition-colors hover:text-foreground"
      >
        <Sparkles className="size-3.5 shrink-0 text-lime transition-transform group-hover:scale-110" />
        <span className="truncate">
          <span>{current.prefix}</span>
          <span className={`font-semibold ${current.color}`}>{current.highlight}</span>
          <span>{current.suffix}</span>
        </span>
        <ChevronDown className="size-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
      </button>

      {/* Right side Highlighted Enhance Icon Button (no popover blocking clicks) */}
      <div className="ml-2 shrink-0">
        {isEnhancing ? (
          <StopEnhanceButton onStop={onStopEnhance} />
        ) : (
          <button
            type="button"
            disabled={!hasInput}
            onClick={onEnhanceSpec}
            title={
              hasInput
                ? "Improve this prompt with AI"
                : "Type a prompt to enhance"
            }
            className={`group relative flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
              hasInput
                ? "border border-lime/50 bg-lime/10 text-lime shadow-xs shadow-lime/20 hover:scale-105 hover:border-lime hover:bg-lime/20 active:scale-95"
                : "cursor-not-allowed border border-transparent text-muted/40 opacity-40"
            }`}
          >
            <Sparkles
              className={`size-3.5 transition-transform ${
                hasInput
                  ? "text-lime group-hover:scale-110"
                  : "text-muted"
              }`}
            />
            {hasInput && (
              <span className="text-[11px] font-semibold text-lime">
                Enhance
              </span>
            )}
            {isEnhancementNeeded && (
              <span className="absolute -top-1 -right-1 size-2 animate-pulse rounded-full bg-lime ring-2 ring-surface-2" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
