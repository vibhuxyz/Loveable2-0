import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { ActionElement } from "./ActionElement";

interface SparkleButtonProps {
  readonly children: ReactNode;
  readonly href?: string;
  readonly onClick?: () => void;
  readonly className?: string;
}

export function SparkleButton({ children, href, onClick, className }: SparkleButtonProps) {
  return (
    <ActionElement
      href={href}
      onClick={onClick}
      className={cn(
        "group/sparkle relative isolate inline-flex animate-button-bob cursor-pointer items-center gap-2 overflow-hidden rounded-xl border-b-4 border-black/35 bg-lime px-6 py-3 text-[15px] font-bold text-black! shadow-[0_12px_30px_-10px_rgba(227,252,24,0.55)] transition duration-150 hover:animate-none hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_16px_40px_-10px_rgba(227,252,24,0.8)] active:translate-y-0.5 active:border-b-0 motion-reduce:animate-none motion-reduce:transition-none",
        className,
      )}
    >
      <span aria-hidden className="absolute inset-y-0 -left-10 -z-10 w-10 -skew-x-12 animate-sweep bg-white/45 blur-sm motion-reduce:hidden" />
      <Sparkles className="size-4 animate-sparkle motion-reduce:animate-none" strokeWidth={2.5} />
      {children}
    </ActionElement>
  );
}
