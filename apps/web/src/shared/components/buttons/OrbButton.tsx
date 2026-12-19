import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import { ActionElement } from "./ActionElement";

interface OrbButtonProps {
  readonly children: ReactNode;
  readonly href?: string;
  readonly onClick?: () => void;
  readonly className?: string;
}

export function OrbButton({ children, href, onClick, className }: OrbButtonProps) {
  return (
    <ActionElement href={href} onClick={onClick} className={cn("group/orb inline-flex cursor-pointer items-center gap-2", className)}>
      <span className="rounded-xl bg-lime px-6 py-3.5 text-[14.5px] font-bold text-black! transition duration-300 group-hover/orb:-translate-x-0.5 group-hover/orb:brightness-110">
        {children}
      </span>
      <span className="grid size-12 place-items-center rounded-full bg-foreground text-background transition duration-300 group-hover/orb:rotate-45 group-hover/orb:bg-lime group-hover/orb:text-black motion-reduce:transition-none">
        <ArrowUpRight className="size-5" strokeWidth={2.5} />
      </span>
    </ActionElement>
  );
}
