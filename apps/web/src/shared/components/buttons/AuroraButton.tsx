import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { ActionElement } from "./ActionElement";

const BLOBS = [
  "left-0 top-0 h-14 w-24 bg-lime/60",
  "left-0 bottom-0 h-14 w-24 bg-blue/60 [animation-delay:-1.5s] [animation-duration:5.5s]",
  "left-0 top-1/4 h-12 w-20 bg-pink/55 [animation-delay:-3s] [animation-duration:6.5s]",
] as const;

interface AuroraButtonProps {
  readonly children: ReactNode;
  readonly href?: string;
  readonly onClick?: () => void;
  readonly className?: string;
}

export function AuroraButton({ children, href, onClick, className }: AuroraButtonProps) {
  return (
    <ActionElement
      href={href}
      onClick={onClick}
      className={cn(
        "group/aurora relative isolate inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-full bg-surface-2 px-8 py-3.5 text-[15px] font-semibold text-foreground! shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_14px_34px_-14px_rgba(0,0,0,0.9)] ring-1 ring-border transition duration-300 hover:-translate-y-0.5 hover:ring-lime/50 active:translate-y-0 motion-reduce:transition-none",
        className,
      )}
    >
      {BLOBS.map((blob) => (
        <span
          key={blob}
          aria-hidden
          className={cn("absolute -z-10 animate-aurora-drift rounded-full blur-xl group-hover/aurora:[animation-play-state:running] motion-reduce:animate-none", blob)}
        />
      ))}
      {children}
    </ActionElement>
  );
}
