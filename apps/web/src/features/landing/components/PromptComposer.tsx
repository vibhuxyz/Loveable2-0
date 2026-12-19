import { ChunkyButton, ProgressButton } from "@/shared/components/buttons";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { DEFAULT_PROMPT, QUICK_PROMPTS, STACK_BADGES } from "../data/content";

const HEADER_OFFSET_PX = 76;
const INLINE_CLASS = "mx-auto max-w-270 px-6 pt-5 pb-4 text-center sm:pt-8 sm:pb-5";
const DOCK_MOTION = { durationMs: 700, easing: "cubic-bezier(0.22, 1, 0.36, 1)" } as const;
const DOCKED_CLASS = "fixed inset-x-0 bottom-10 z-30 mx-auto max-w-270 px-6 text-center";

export function PromptComposer({ onSubmit }: { onSubmit: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [promptText, setPromptText] = useState(DEFAULT_PROMPT);
  const [isDocked, setIsDocked] = useState(false);
  const [reservedHeightPx, setReservedHeightPx] = useState(0);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const previousTopRef = useRef<number | null>(null);
  const isDockedRef = useRef(false);

  useLayoutEffect(() => {
    isDockedRef.current = isDocked;
    const composer = composerRef.current;
    const previousTop = previousTopRef.current;
    previousTopRef.current = null;
    if (!composer || previousTop === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const offsetPx = previousTop - composer.getBoundingClientRect().top;
    composer.animate(
      [{ transform: `translateY(${offsetPx}px)` }, { transform: "translateY(0)" }],
      { duration: DOCK_MOTION.durationMs, easing: DOCK_MOTION.easing },
    );
  }, [isDocked]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const isScrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < HEADER_OFFSET_PX;
        if (isScrolledPast) setReservedHeightPx(composerRef.current?.offsetHeight ?? 0);
        if (isScrolledPast !== isDockedRef.current) previousTopRef.current = composerRef.current?.getBoundingClientRect().top ?? null;
        setIsDocked(isScrolledPast);
      },
      { rootMargin: `-${HEADER_OFFSET_PX}px 0px 0px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative" style={isDocked ? { height: reservedHeightPx } : undefined}>
      <div ref={sentinelRef} aria-hidden className="pointer-events-none absolute top-0 h-px w-full" />
    <div ref={composerRef} className={isDocked ? DOCKED_CLASS : INLINE_CLASS}>
      <div
        className={cn(
          "pointer-events-auto mx-auto text-left transition-[max-width] duration-300 ease-out",
          isOpen ? "max-w-210" : "max-w-155",
        )}
      >
        {isOpen ? (
          <div className="rounded-[20px] border border-[#3a3d3f] bg-surface p-3.5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.95)]">
            <div className="flex items-center gap-2 px-1.5 pb-2.5 font-geist-mono text-xs text-muted">
              <span className="size-[7px] animate-pulse-dot rounded-full bg-lime" />
              appwright agent · ready
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="ml-auto cursor-pointer font-geist-mono text-xs text-muted hover:text-foreground"
              >
                collapse ↑
              </button>
            </div>
            <textarea
              aria-label="Describe the app you want to build"
              value={promptText}
              onChange={(event) => setPromptText(event.target.value)}
              rows={3}
              placeholder="Build me an ecommerce app with login, products, cart, Stripe payments, admin dashboard and deployment."
              className="block w-full resize-none rounded-2xl border border-border-soft bg-background px-4.5 py-4 text-base leading-relaxed text-foreground outline-none focus:border-[#3a3d3f]"
            />
            <div className="flex flex-wrap gap-2 px-0.5 pt-3">
              {QUICK_PROMPTS.map((quickPrompt) => (
                <button
                  key={quickPrompt.label}
                  type="button"
                  onClick={() => setPromptText(quickPrompt.prompt)}
                  className="cursor-pointer rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-foreground-secondary hover:bg-surface-3 hover:text-foreground"
                >
                  {quickPrompt.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-3.5">
              <div className="flex min-w-45 flex-1 items-center gap-2 font-geist-mono text-xs text-muted">
                {STACK_BADGES.map((stack) => (
                  <span
                    key={stack}
                    className="rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-foreground-secondary"
                  >
                    {stack}
                  </span>
                ))}
              </div>
              <ChunkyButton href="#how">See the run</ChunkyButton>
              <ProgressButton pendingLabel="Starting your build…" onComplete={onSubmit}>
                Build it free
              </ProgressButton>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="flex w-full cursor-text items-center gap-2 rounded-full border border-border bg-surface py-2.5 pr-2.5 pl-3 text-left shadow-[0_22px_60px_-34px_rgba(0,0,0,0.95)] hover:border-[#3a3d3f] sm:gap-3.5 sm:pl-5.5"
          >
            <span className="size-[7px] flex-none animate-pulse-dot rounded-full bg-lime" />
            <span className="min-w-0 flex-1 truncate font-geist text-[15px] text-muted">
              <span className="sm:hidden">Describe your app…</span>
              <span className="hidden sm:inline">Describe the app you want to build…</span>
            </span>
            <span className="flex-none rounded-full bg-lime p-3 text-sm font-bold text-background-deep sm:px-6 sm:text-[14.5px]">
              Build it free
            </span>
          </button>
        )}
      </div>
    </div>
    </div>
  );
}
