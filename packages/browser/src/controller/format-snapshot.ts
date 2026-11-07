import { redactUrl } from "./redact";
import type { PageElement, PageSnapshot } from "./parse-snapshot";

function describeElement(element: PageElement): string {
  const parts = [`[${element.ref}]`, element.role, `"${element.name}"`];
  if (element.inputType !== undefined && element.inputType !== "text") parts.push(`type=${element.inputType}`);
  if (element.value !== undefined && element.value !== "") parts.push(`value="${element.value}"`);
  if (element.isChecked !== undefined) parts.push(element.isChecked ? "(checked)" : "(unchecked)");
  if (element.isDisabled) parts.push("(disabled)");
  if (element.href !== undefined) parts.push(`-> ${element.href}`);
  return parts.join(" ");
}

export function formatSnapshot(snapshot: PageSnapshot, url: string, generation: number): string {
  const lines = [`Page "${snapshot.title}" at ${redactUrl(url)} (state ${generation})`];
  if (snapshot.headings.length > 0) lines.push(`Headings: ${snapshot.headings.join(" | ")}`);
  const hidden = snapshot.totalCandidates - snapshot.elements.length;
  lines.push(`Interactive elements (${snapshot.elements.length}${hidden > 0 ? `, +${hidden} not listed` : ""}):`);
  lines.push(...snapshot.elements.map(describeElement));
  return lines.join("\n");
}
