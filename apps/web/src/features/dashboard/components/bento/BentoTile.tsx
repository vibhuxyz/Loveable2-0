import type { PointerEvent, ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const SPOTLIGHT_BACKGROUND =
  "radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--color-foreground) 16%, transparent), transparent 70%)";

function trackPointer(event: PointerEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mx", `${event.clientX - bounds.left}px`);
  event.currentTarget.style.setProperty("--my", `${event.clientY - bounds.top}px`);
}

export function BentoTile({ className, children }: { readonly className: string; readonly children: ReactNode }) {
  return (
    <article
      data-tile
      onPointerMove={trackPointer}
      className={cn(
        "group/tile relative overflow-hidden rounded-3xl transition duration-300 ease-out",
        "hover:-translate-y-1 hover:scale-[1.015] hover:shadow-2xl hover:shadow-black/60 hover:opacity-100!",
        "group-has-[[data-tile]:hover]/bento:opacity-60 motion-reduce:transform-none",
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/tile:opacity-100"
        style={{ background: SPOTLIGHT_BACKGROUND }}
      />
    </article>
  );
}
