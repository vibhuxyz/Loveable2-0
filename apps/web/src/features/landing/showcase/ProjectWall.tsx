import { useState } from "react";
import { BRAND_NAME } from "@/shared/components/brand";
import { MIN_LOOP_SECONDS, PROJECT_COLUMNS, SPEED_BAND_SECONDS } from "./constants";

const COPIES = 8;

function createMotion() {
  const oppositeColumn = Math.floor(Math.random() * PROJECT_COLUMNS.length);
  const isReversed = Math.random() < 0.5;
  return PROJECT_COLUMNS.map((column, index) => {
    const duration = MIN_LOOP_SECONDS + (index + Math.random()) * SPEED_BAND_SECONDS;
    const isUp = (index === oppositeColumn) === isReversed;
    return {
      ...column,
      animation: isUp ? "motion-safe:animate-marquee-up" : "motion-safe:animate-marquee-down",
      style: { animationDuration: `${duration}s`, animationDelay: `-${Math.random() * duration}s` },
    };
  });
}

function ProjectColumn({ animation, projects, style }: ReturnType<typeof createMotion>[number]) {
  return (
    <div style={style} className={`h-fit snap-center hover:[animation-play-state:paused] ${animation}`}>
      {Array.from({ length: COPIES }, (_, copy) => (
        <div key={copy} aria-hidden={copy > 0}
          className="grid gap-5 pb-5 motion-reduce:aria-hidden:hidden sm:gap-10 sm:pb-10 lg:gap-12 lg:pb-12">
          {projects.map(({ image, title }) => (
            <img key={image} src={`/showcase/${image}.webp`} alt={title} loading="lazy" decoding="async"
              width={768} height={432} className="aspect-video w-full rounded-lg object-cover sm:rounded-2xl" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ProjectWall() {
  const [columns] = useState(createMotion);
  return (
    <div className="relative bg-background-deep">
      <div className="grid h-dvh snap-x snap-mandatory grid-cols-[repeat(3,72vw)] items-start gap-5 overflow-x-auto overflow-y-hidden mask-[linear-gradient(transparent,black_12%,black_88%,transparent)] px-5 motion-reduce:h-auto motion-reduce:grid-cols-1 motion-reduce:mask-none sm:gap-10 sm:px-10 md:grid-cols-3 md:motion-reduce:grid-cols-3 lg:gap-12 lg:px-12">
        {columns.map((column) => <ProjectColumn key={column.projects[0].image} {...column} />)}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center motion-reduce:static motion-reduce:pb-4 sm:top-8">
        <div className="rounded-full border border-border bg-surface/95 px-4 py-2 shadow-xl backdrop-blur">
          <h2 id="work-title" className="font-mono text-xs font-semibold tracking-widest text-brand-from uppercase">
            Built with {BRAND_NAME}
          </h2>
        </div>
      </div>
    </div>
  );
}
