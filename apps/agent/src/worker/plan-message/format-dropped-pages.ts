export interface DroppedPageLine {
  readonly title: string;
  readonly reason: string;
}

export const MAX_DROPPED_PAGES_LISTED = 40;

export function formatDroppedPages(droppedPages: readonly DroppedPageLine[]): string {
  if (droppedPages.length === 0) return "";
  const listed = droppedPages.slice(0, MAX_DROPPED_PAGES_LISTED).map((page) => `- ${page.title} (${page.reason})`);
  const hidden = droppedPages.length - MAX_DROPPED_PAGES_LISTED;
  const rest = hidden > 0 ? [`(+${hidden} more)`] : [];
  return ["Page tasks skipped:", ...listed, ...rest].join("\n");
}
