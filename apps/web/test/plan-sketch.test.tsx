import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanSketch } from "@/features/agent/questions/step-views/plan-sketch";

const PAGES = [
  { route: "/", title: "Home page", purpose: "List your todos" },
  { route: "/shared", title: "Shared", purpose: "Todos shared with you" },
  { route: "/settings", title: "Settings", purpose: "Account settings" },
] as const;

function render(): string {
  return renderToStaticMarkup(
    <PlanSketch
      pages={PAGES}
      renderPage={(page) => <p data-sketch={page.route}>sketch</p>}
      describePage={(page) => page.purpose}
    />,
  );
}

describe("PlanSketch", () => {
  it("draws only the first page's skeleton, inside a browser frame at its route", () => {
    const html = render();
    expect(html.match(/data-sketch=/g)).toHaveLength(1);
    expect(html).toContain('data-sketch="/"');
    expect(html).toContain("List your todos");
    expect(html).not.toContain("Todos shared with you");
  });

  it("shows one tab per page with the first one selected", () => {
    const html = render();
    expect(html.match(/role="tab"/g)).toHaveLength(PAGES.length);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-selected="true"[^>]*>Home page</);
  });

  it("renders nothing for a plan without pages", () => {
    expect(renderToStaticMarkup(<PlanSketch pages={[]} renderPage={() => null} describePage={() => ""} />)).toBe("");
  });
});
