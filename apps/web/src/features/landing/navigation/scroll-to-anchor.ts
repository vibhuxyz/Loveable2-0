import type { MouseEvent } from "react";

export function scrollToAnchor(event: MouseEvent<HTMLElement>): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || !(event.target instanceof Element)) return;
  const href = event.target.closest('a[href^="#"]')?.getAttribute("href");
  if (!href) return;
  event.preventDefault();
  const section = document.getElementById(href.slice(1));
  if (section) section.scrollIntoView();
  else event.currentTarget.scrollTo({ top: 0 });
}
