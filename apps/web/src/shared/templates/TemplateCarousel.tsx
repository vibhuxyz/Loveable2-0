import { useCallback, useEffect, useMemo, useState } from "react";
import { SparkleButton } from "@/shared/components/buttons";
import { cn } from "@/shared/lib/cn";
import { CommunityFrame } from "./CommunityFrame";
import { buildSlides, type CommunityApp } from "./slides";
import { TemplateLoop } from "./TemplateLoop";
import { useTemplates } from "./use-templates";

const LOOP_DURATION_MS = 10000;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const FRAME_COLORS = [
  { border: "border-lime", text: "text-lime", glow: "hover:shadow-[0_30px_90px_-30px] hover:shadow-lime/60" },
  { border: "border-pink", text: "text-pink", glow: "hover:shadow-[0_30px_90px_-30px] hover:shadow-pink/60" },
  { border: "border-blue", text: "text-blue", glow: "hover:shadow-[0_30px_90px_-30px] hover:shadow-blue/60" },
  { border: "border-amber-400", text: "text-amber-400", glow: "hover:shadow-[0_30px_90px_-30px] hover:shadow-amber-400/60" },
  { border: "border-sky-400", text: "text-sky-400", glow: "hover:shadow-[0_30px_90px_-30px] hover:shadow-sky-400/60" },
] as const;

interface TemplateCarouselProps {
  readonly onSeeLive: () => void;
  readonly communityApps?: readonly CommunityApp[];
}

const NO_APPS: readonly CommunityApp[] = [];

export function TemplateCarousel({ onSeeLive, communityApps = NO_APPS }: TemplateCarouselProps) {
  const templates = useTemplates();
  const slides = useMemo(() => buildSlides(templates, communityApps), [templates, communityApps]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const showNext = useCallback(() => setActiveIndex((index) => (index + 1) % slides.length), [slides.length]);

  useEffect(() => {
    const isTimed = slides[activeIndex]?.kind === "app" || window.matchMedia(REDUCED_MOTION_QUERY).matches;
    if (isPaused || !isTimed) return;
    const timer = window.setTimeout(showNext, LOOP_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [activeIndex, isPaused, showNext, slides]);

  const activeSlide = slides[activeIndex];
  const frameColor = FRAME_COLORS[activeIndex % FRAME_COLORS.length];
  if (!activeSlide || !frameColor) return null;

  return (
    <div
      onPointerEnter={() => setIsPaused(true)}
      onPointerLeave={() => setIsPaused(false)}
      className={cn("group/frame relative min-w-0 overflow-hidden rounded-[28px] border-[6px] bg-black shadow-[0_30px_80px_-40px_#000] transition duration-500 hover:-translate-y-1.5 hover:scale-[1.01] motion-reduce:transform-none", frameColor.border, frameColor.glow)}
    >
      <div key={activeSlide.id} className="animate-carousel-in motion-reduce:animate-none">
        {activeSlide.kind === "app" ? <CommunityFrame app={activeSlide.app} /> : <TemplateLoop template={activeSlide.template} className="aspect-[32/10] rounded-none border-0 shadow-none" onLoopEnd={showNext} loopDurationMs={LOOP_DURATION_MS} isPaused={isPaused} isTiltDisabled />}
      </div>
      <span className={cn("absolute bottom-6 left-4 rounded-full bg-black/60 px-3 py-1 text-xs font-bold backdrop-blur-sm transition-colors duration-700", frameColor.text)}>
        {activeSlide.name}
      </span>
      <span className={cn("absolute top-12 left-4 rounded-full bg-black/60 px-3 py-1 text-xs font-bold opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover/frame:opacity-100", frameColor.text)}>
        Paused
      </span>
      <div role="tablist" aria-label="Apps built with Loveable2.0" className="absolute top-1/2 right-3 flex -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-black/50 px-1.5 py-2.5 backdrop-blur-sm">
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={slide.name}
              onClick={() => setActiveIndex(index)}
              className={cn("relative w-1.5 cursor-pointer overflow-hidden rounded-full bg-white/30 transition-all duration-300", isActive ? "h-7" : "h-1.5 hover:bg-white/60")}
            >
              {isActive ? (
                <span
                  aria-hidden
                  key={activeIndex}
                  className={cn("absolute inset-0 origin-top animate-progress-fill-y bg-current motion-reduce:hidden", frameColor.text)}
                  style={{ ["--progress-duration" as string]: `${LOOP_DURATION_MS}ms`, animationPlayState: isPaused ? "paused" : "running" }}
                />
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="absolute inset-x-0 bottom-5 z-10 flex justify-center">
        <SparkleButton onClick={onSeeLive}>See live</SparkleButton>
      </div>
    </div>
  );
}
