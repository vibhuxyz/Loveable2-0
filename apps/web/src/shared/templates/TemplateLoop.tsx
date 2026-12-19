import type { PointerEvent } from "react";
import type { TemplateItem } from "./data";
import { cn } from "@/shared/lib/cn";
import { TemplateScreen } from "./screens";

const MAX_TILT_DEGREES = 6;

function tiltTowardPointer(event: PointerEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  const style = event.currentTarget.style;
  style.setProperty("--rx", `${(0.5 - y) * MAX_TILT_DEGREES * 2}deg`);
  style.setProperty("--ry", `${(x - 0.5) * MAX_TILT_DEGREES * 2}deg`);
  style.setProperty("--mx", `${x * 100}%`);
  style.setProperty("--my", `${y * 100}%`);
}

function resetTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty("--rx", "0deg");
  event.currentTarget.style.setProperty("--ry", "0deg");
}

interface TemplateLoopProps {
  readonly template: TemplateItem;
  readonly className?: string;
  readonly onLoopEnd?: () => void;
  readonly loopDurationMs?: number;
  readonly isPaused?: boolean;
  readonly isTiltDisabled?: boolean;
}

export function TemplateLoop({ template, className, onLoopEnd, loopDurationMs, isPaused, isTiltDisabled }: TemplateLoopProps) {
  const isSingleRun = onLoopEnd !== undefined;
  const scrollStyle = {
    ...(loopDurationMs ? { animationDuration: `${loopDurationMs}ms` } : {}),
    ...(isSingleRun ? { animationIterationCount: 1, animationFillMode: "forwards" } : {}),
    ...(isPaused ? { animationPlayState: "paused" } : {}),
  } as const;

  return (
    <div
      onPointerMove={tiltTowardPointer}
      onPointerLeave={resetTilt}
      className={cn("group/loop relative aspect-4/3 w-full overflow-hidden rounded-2xl border border-border/60 bg-surface shadow-2xl shadow-black/50 transition-transform duration-200 ease-out motion-reduce:transform-none", !isTiltDisabled && "[transform:perspective(1000px)_rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))]", className)}
    >
      <div aria-hidden className={cn("pointer-events-none absolute inset-0 bg-linear-to-br", template.color)} />
      <div className="relative flex h-7 items-center gap-1.5 border-b border-border/50 bg-background/70 px-3">
        <span className="size-2 rounded-full bg-rose-500/80" />
        <span className="size-2 rounded-full bg-amber-500/80" />
        <span className="size-2 rounded-full bg-emerald-500/80" />
        <span className="mx-auto rounded-md bg-surface-2 px-6 py-0.5 font-mono text-[9px] text-muted">{template.id}.appwright.app</span>
      </div>
      <div className={cn("relative h-[calc(100%-28px)] overflow-hidden", template.accent)}>
        {template.previewVideoUrl ? (
          <video src={template.previewVideoUrl} autoPlay loop={!isSingleRun} muted playsInline onEnded={onLoopEnd} className="size-full object-cover" />
        ) : (
          <div className="size-full [container-type:size]">
            <div onAnimationEnd={onLoopEnd} style={scrollStyle} className="animate-auto-scroll-fill group-hover/loop:[animation-play-state:paused] motion-reduce:animate-none">
              <TemplateScreen templateId={template.id} />
            </div>
          </div>
        )}
      </div>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/loop:opacity-100"
        style={{ background: "radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--color-foreground) 12%, transparent), transparent 70%)" }}
      />
    </div>
  );
}
