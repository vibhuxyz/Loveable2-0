import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { ActionElement } from "./ActionElement";

type ChunkyTone = "outline" | "solid";

const TONE_CLASS: Record<ChunkyTone, string> = {
  outline: "border-border bg-background text-foreground! hover:bg-surface-2",
  solid: "border-black/35 bg-lime text-black! hover:brightness-105",
};

interface ChunkyButtonProps {
  readonly children: ReactNode;
  readonly tone?: ChunkyTone;
  readonly href?: string;
  readonly onClick?: () => void;
  readonly className?: string;
}

export function ChunkyButton({ children, tone = "outline", href, onClick, className }: ChunkyButtonProps) {
  return (
    <ActionElement
      href={href}
      onClick={onClick}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-6 py-3 text-sm font-extrabold tracking-wide uppercase transition duration-100 active:translate-y-0.5 active:border-b-2 motion-reduce:transition-none",
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </ActionElement>
  );
}
