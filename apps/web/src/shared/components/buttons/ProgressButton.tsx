import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

type ProgressTone = "lime" | "pink";
type ProgressSize = "sm" | "md";

const PROGRESS_DURATION_MS = 800;
const TONE_CLASS: Record<ProgressTone, string> = {
  lime: "bg-lime text-black",
  pink: "bg-linear-to-r from-pink to-pink-light text-white",
};
const SIZE_CLASS: Record<ProgressSize, string> = {
  sm: "rounded-[9px] px-4.5 py-2 text-[13px]",
  md: "rounded-[11px] px-6.5 py-3.5 text-[14.5px]",
};

interface ProgressButtonProps {
  readonly children: ReactNode;
  readonly pendingLabel: string;
  readonly onComplete: () => void;
  readonly tone?: ProgressTone;
  readonly size?: ProgressSize;
  readonly className?: string;
}

export function ProgressButton({ children, pendingLabel, onComplete, tone = "lime", size = "md", className }: ProgressButtonProps) {
  const [isRunning, setIsRunning] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const start = () => {
    if (isRunning) return;
    setIsRunning(true);
    timerRef.current = window.setTimeout(() => {
      setIsRunning(false);
      onComplete();
    }, PROGRESS_DURATION_MS);
  };

  return (
    <button
      type="button"
      onClick={start}
      disabled={isRunning}
      aria-busy={isRunning}
      className={cn(
        "group/progress relative isolate inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden font-bold shadow-[0_14px_40px_-18px_rgba(227,252,24,0.6)] transition duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-progress motion-reduce:transition-none",
        TONE_CLASS[tone],
        SIZE_CLASS[size],
        className,
      )}
    >
      <span aria-hidden className="absolute inset-y-0 -left-full -z-10 w-1/2 -skew-x-12 bg-white/40 blur-md transition-transform duration-700 group-hover/progress:translate-x-[400%] motion-reduce:hidden" />
      {isRunning ? <span aria-hidden className="absolute inset-0 -z-10 origin-left animate-progress-fill bg-black/20" /> : null}
      {isRunning ? pendingLabel : children}
    </button>
  );
}
