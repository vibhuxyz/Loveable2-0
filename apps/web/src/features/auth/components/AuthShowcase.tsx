import { BRAND_NAME } from "@/shared/components/brand";
import { cn } from "@/shared/lib/cn";
import {
  SHOWCASE_COLUMNS,
  SHOWCASE_SHOT_HEIGHT,
  SHOWCASE_SHOT_WIDTH,
  type ShowcaseShot,
} from "../constants";

const LOOP_COPIES = [0, 1] as const;
const COLUMN_ANIMATIONS = [
  "motion-safe:animate-marquee-up",
  "motion-safe:animate-marquee-down",
] as const;

function ShotCard({ shot, isDuplicate }: { shot: ShowcaseShot; isDuplicate: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-1.5 shadow-xl shadow-black/30">
      <img
        src={shot.src}
        alt={isDuplicate ? "" : shot.alt}
        width={SHOWCASE_SHOT_WIDTH}
        height={SHOWCASE_SHOT_HEIGHT}
        decoding="async"
        className="aspect-video w-full rounded-xl object-cover"
      />
    </div>
  );
}

function ShowcaseColumn({ shots, animation }: { shots: readonly ShowcaseShot[]; animation: string }) {
  return (
    <div className={cn("flex flex-col gap-5", animation)}>
      {LOOP_COPIES.flatMap((copy) =>
        shots.map((shot) => (
          <div key={`${copy}-${shot.src}`} aria-hidden={copy > 0 || undefined}>
            <ShotCard shot={shot} isDuplicate={copy > 0} />
          </div>
        )),
      )}
    </div>
  );
}

export function AuthShowcase() {
  return (
    <div className="relative hidden overflow-hidden border-r border-border bg-background lg:block">
      <div className="absolute inset-0 grid grid-cols-2 gap-5 mask-[linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)] px-8">
        {SHOWCASE_COLUMNS.map((shots, index) => (
          <ShowcaseColumn key={shots[0]?.src ?? index} shots={shots} animation={COLUMN_ANIMATIONS[index] ?? ""} />
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-center">
        <span className="rounded-full border border-border bg-surface/80 px-6 py-2.5 font-mono text-xs font-semibold tracking-[0.3em] text-brand-from uppercase shadow-lg backdrop-blur">
          Built with {BRAND_NAME}
        </span>
      </div>
    </div>
  );
}
