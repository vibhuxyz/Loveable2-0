import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { BRAND_NAME } from "@/shared/components/brand";
import { PROJECT_COLUMNS } from "./constants";

const COPIES = ["original", "repeat"] as const;

function ProjectColumn({ animation, projects }: (typeof PROJECT_COLUMNS)[number]) {
  return (
    <div className={`h-fit group-hover:[animation-play-state:paused] group-data-paused:[animation-play-state:paused] ${animation}`}>
      {COPIES.map((copy) => (
        <div key={copy} aria-hidden={copy === "repeat"}
          className="grid gap-3 pb-3 last:motion-reduce:hidden sm:gap-6 sm:pb-6">
          {projects.map(({ image, title }) => (
            <div key={image} className="rounded-xl border border-border bg-surface p-1 shadow-xl sm:rounded-3xl sm:p-2">
              <img src={`/showcase/${image}.webp`} alt={title} loading="lazy" decoding="async"
                width={768} height={432} className="aspect-video w-full rounded-lg object-cover sm:rounded-2xl" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ProjectWall() {
  const [isPaused, setPaused] = useState(false);
  const Icon = isPaused ? Play : Pause;
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border bg-background">
      <div className="group grid aspect-4/3 max-h-180 grid-cols-2 items-start gap-3 overflow-hidden mask-[linear-gradient(transparent,black_18%,black_85%,transparent)] px-3 motion-reduce:aspect-auto motion-reduce:max-h-none motion-reduce:mask-none sm:gap-6 sm:px-8"
        data-paused={isPaused || undefined}>
        {PROJECT_COLUMNS.map((column) => <ProjectColumn key={column.animation} {...column} />)}
      </div>
      <div className="absolute inset-x-0 top-4 flex justify-center motion-reduce:static motion-reduce:pb-4 sm:top-8">
        <div className="flex items-center gap-3 rounded-full border border-border bg-surface/95 px-4 py-2 shadow-xl backdrop-blur">
          <h2 id="work-title" className="font-mono text-xs font-semibold tracking-widest text-brand-from uppercase">
            Built with {BRAND_NAME}
          </h2>
          <button type="button" aria-label={isPaused ? "Play project gallery" : "Pause project gallery"}
            onClick={() => setPaused(!isPaused)}
            className="grid size-8 cursor-pointer place-items-center rounded-full bg-surface-3 hover:text-brand-from motion-reduce:hidden">
            <Icon size={14} fill="currentColor" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
