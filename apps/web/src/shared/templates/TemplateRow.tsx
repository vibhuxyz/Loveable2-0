import { ArrowRight } from "lucide-react";
import type { TemplateItem } from "./data";
import { cn } from "@/shared/lib/cn";
import { GlowButton } from "@/shared/components/buttons";
import { TemplateLoop } from "./TemplateLoop";
import { useRevealOnScroll } from "./use-reveal-on-scroll";

interface TemplateRowProps {
  readonly template: TemplateItem;
  readonly position: number;
  readonly onSelect: (template: TemplateItem) => void;
}

function formatPosition(position: number): string {
  return String(position + 1).padStart(2, "0");
}

export function TemplateRow({ template, position, onSelect }: TemplateRowProps) {
  const { ref, isRevealed } = useRevealOnScroll<HTMLElement>();
  const isMediaFirst = position % 2 === 0;
  return (
    <article
      ref={ref}
      className={cn(
        "grid items-center gap-8 transition-all duration-700 ease-out lg:grid-cols-2 lg:gap-14 motion-reduce:transition-none",
        isRevealed ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100",
      )}
    >
      <div className={cn(!isMediaFirst && "lg:order-2")}>
        <TemplateLoop template={template} />
      </div>
      <div className="space-y-6">
        <div>
          <p className={cn("flex items-center gap-3 text-xs font-bold tracking-widest uppercase", template.accent)}>
            <span className="font-mono text-2xl opacity-40">{formatPosition(position)}</span>
            About app
          </p>
          <h3 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{template.name}</h3>
          <p className="mt-2 max-w-md text-sm text-muted sm:text-base">{template.description}</p>
        </div>
        <ul className="space-y-2">
          {template.features.map((feature, index) => (
            <li
              key={feature}
              className="group/feature flex cursor-default items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-sm text-foreground-secondary transition-all duration-200 hover:translate-x-1 hover:border-border/70 hover:bg-surface hover:text-foreground"
            >
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full bg-current/15 font-mono text-[11px] font-bold transition-colors group-hover/feature:bg-current group-hover/feature:text-background", template.accent)}>
                {index + 1}
              </span>
              <span>{feature}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-1.5">
          {template.tags.map((tag) => (
            <span key={tag} className="rounded-md border border-border/60 bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-foreground-secondary">{tag}</span>
          ))}
        </div>
        <GlowButton onClick={() => onSelect(template)}>
          Use template
          <ArrowRight className="size-4" />
        </GlowButton>
      </div>
    </article>
  );
}
