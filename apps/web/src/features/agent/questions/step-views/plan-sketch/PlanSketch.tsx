import { useId, useState, type ReactNode } from "react";
import { BrowserFrame } from "./BrowserFrame";
import { PageTabs } from "./PageTabs";
import { tabId } from "./tab-id";
import type { SketchPage } from "./types";

interface PlanSketchProps<Page extends SketchPage> {
  pages: readonly Page[];
  renderPage: (page: Page) => ReactNode;
  describePage: (page: Page) => string;
}

export function PlanSketch<Page extends SketchPage>({ pages, renderPage, describePage }: PlanSketchProps<Page>) {
  const idPrefix = useId();
  const [selectedRoute, setSelectedRoute] = useState(pages[0]?.route);
  const selected = pages.find((page) => page.route === selectedRoute) ?? pages[0];
  if (!selected) return null;
  return (
    <div className="space-y-2">
      <PageTabs pages={pages} selectedRoute={selected.route} idPrefix={idPrefix} onSelect={setSelectedRoute} />
      <div role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={tabId(idPrefix, selected.route)}>
        <BrowserFrame address={selected.route}>{renderPage(selected)}</BrowserFrame>
        <p className="mt-1.5 text-xs leading-snug text-muted">{describePage(selected)}</p>
      </div>
    </div>
  );
}
