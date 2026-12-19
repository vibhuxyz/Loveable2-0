import { ArrowRight } from "lucide-react";
import { useState } from "react";
import type { TemplateItem } from "./data";
import { TemplateRow } from "./TemplateRow";
import { useTemplates } from "./use-templates";

const INITIAL_TEMPLATE_COUNT = 3;

export function TemplateList({ onSelectTemplate }: { readonly onSelectTemplate: (template: TemplateItem) => void }) {
  const templates = useTemplates();
  const [isExpanded, setIsExpanded] = useState(false);
  const visibleTemplates = isExpanded ? templates : templates.slice(0, INITIAL_TEMPLATE_COUNT);
  const hasMore = templates.length > INITIAL_TEMPLATE_COUNT;

  return (
    <div className="space-y-10">
      <div className="space-y-16">
        {visibleTemplates.map((template, index) => (
          <TemplateRow key={template.id} template={template} position={index} onSelect={onSelectTemplate} />
        ))}
      </div>
      {hasMore && !isExpanded ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="group flex cursor-pointer items-center gap-1.5 rounded-xl border border-border/70 px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-lime hover:text-lime"
          >
            <span>View all templates</span>
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
