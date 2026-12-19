import { Pause, Play } from "lucide-react";
import { useShowcase, useVideoPlayback } from "../hooks";
import { PromptComposer } from "./PromptComposer";

export function ShowcaseStrip({ onSubmit }: { onSubmit: () => void }) {
  const { source, poster, advance, fallback } = useShowcase();
  const { videoRef, isPaused, togglePlayback } = useVideoPlayback(source);
  const Icon = isPaused ? Play : Pause;

  return (
    <section
      id="top"
      aria-label="App previews"
      className="relative grid min-h-[max(78svh,48vw)] scroll-mt-20 grid-cols-1 items-center border-b border-border-soft py-14"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <video
          ref={videoRef}
          src={source}
          poster={poster}
          preload="none"
          muted
          playsInline
          onEnded={advance}
          onError={fallback}
          className="size-full bg-surface object-cover"
        />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--color-background-deep)_0%,transparent_65%)] opacity-65" />
        <div className="absolute inset-0 bg-linear-to-b from-background/25 via-background/10 to-background/60" />
      </div>
      <PromptComposer onSubmit={onSubmit} />
      <button
        type="button"
        aria-label={isPaused ? "Play app previews" : "Pause app previews"}
        onClick={togglePlayback}
        className="absolute right-5 bottom-5 grid size-10 cursor-pointer place-items-center rounded-full border border-border bg-background-deep/85 text-foreground hover:text-lime focus-visible:outline-lime sm:right-7 sm:bottom-7"
      >
        <Icon className="size-4 fill-current" />
      </button>
    </section>
  );
}
