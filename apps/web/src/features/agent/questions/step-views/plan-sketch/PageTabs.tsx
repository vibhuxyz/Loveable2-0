import type { KeyboardEvent } from "react";
import { Button } from "@/shared/components/ui/Button";
import { cn } from "@/shared/lib/cn";
import { tabId } from "./tab-id";
import type { SketchPage } from "./types";

interface PageTabsProps {
  pages: readonly SketchPage[];
  selectedRoute: string;
  idPrefix: string;
  onSelect: (route: string) => void;
}

const STEP_BY_KEY: Readonly<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowLeft: -1 };

function neighbourRoute(pages: readonly SketchPage[], selectedRoute: string, step: 1 | -1): string | undefined {
  const index = pages.findIndex((page) => page.route === selectedRoute);
  return pages[(index + step + pages.length) % pages.length]?.route;
}

export function PageTabs({ pages, selectedRoute, idPrefix, onSelect }: PageTabsProps) {
  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP_BY_KEY[event.key];
    const next = step === undefined ? undefined : neighbourRoute(pages, selectedRoute, step);
    if (next === undefined) return;
    event.preventDefault();
    onSelect(next);
    document.getElementById(tabId(idPrefix, next))?.focus();
  };
  return (
    <div role="tablist" aria-label="Pages" onKeyDown={moveFocus} className="flex gap-1 overflow-x-auto pb-0.5">
      {pages.map((page) => {
        const isSelected = page.route === selectedRoute;
        return (
          <Button
            key={page.route}
            id={tabId(idPrefix, page.route)}
            role="tab"
            aria-selected={isSelected}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={isSelected ? 0 : -1}
            variant={isSelected ? "secondary" : "outline"}
            size="sm"
            onClick={() => onSelect(page.route)}
            className={cn("shrink-0 whitespace-nowrap", !isSelected && "border-transparent")}
          >
            {page.title}
          </Button>
        );
      })}
    </div>
  );
}
