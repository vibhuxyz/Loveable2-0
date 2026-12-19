import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { ActionElement } from "./ActionElement";

const GRAIN_IMAGE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
const RAY_ANGLES = [-60, -36, -12, 12, 36, 60] as const;

function Rays() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      {RAY_ANGLES.map((angle) => (
        <span
          key={angle}
          className="absolute h-0.5 w-4 rounded-full bg-lime/0 transition-all duration-500 ease-out [transform:rotate(var(--angle))_translateX(var(--near))] group-hover/glow:bg-lime/70 group-hover/glow:[transform:rotate(var(--angle))_translateX(var(--far))] motion-reduce:transition-none"
          style={{ ["--angle" as string]: `${angle}deg`, ["--near" as string]: "5.5rem", ["--far" as string]: "7rem" }}
        />
      ))}
    </span>
  );
}

interface GlowButtonProps {
  readonly children: ReactNode;
  readonly onClick?: () => void;
  readonly href?: string;
  readonly className?: string;
}

export function GlowButton({ children, onClick, href, className }: GlowButtonProps) {
  return (
    <span className={cn("group/glow relative inline-flex", className)}>
      <Rays />
      <span className="relative rounded-2xl bg-lime/20 p-1.5 ring-1 ring-lime/30 transition-shadow duration-300 group-hover/glow:shadow-[0_0_40px_-6px] group-hover/glow:shadow-lime/50">
        <ActionElement
          href={href}
          onClick={onClick}
          className="relative isolate flex h-12 cursor-pointer items-center gap-2 overflow-hidden rounded-xl bg-linear-to-b from-lime/80 to-lime px-8 text-base font-semibold text-black! shadow-[inset_0_0_14px_rgba(255,255,255,0.45),inset_0_-2px_0_rgba(255,255,255,0.7)] ring-1 ring-white/50 transition active:scale-98 motion-reduce:transition-none"
        >
          <span aria-hidden className="absolute inset-0 -z-10 opacity-25 mix-blend-overlay" style={{ backgroundImage: GRAIN_IMAGE }} />
          <span aria-hidden className="absolute inset-y-0 -left-full -z-10 w-1/2 -skew-x-12 bg-white/40 blur-md transition-transform duration-700 group-hover/glow:translate-x-[400%] motion-reduce:hidden" />
          {children}
        </ActionElement>
      </span>
    </span>
  );
}
