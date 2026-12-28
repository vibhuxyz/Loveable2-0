import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanComparison } from "@/shared/plan-comparison";
import { LandingPage } from "@/features/landing/components/LandingPage";
import { Capabilities } from "@/features/landing/capabilities";
import { WorkspacePreviewSection } from "@/features/landing/components/WorkspacePreviewSection";
import { ShowcaseStrip } from "@/features/landing/components/ShowcaseStrip";

function renderLanding(count: number, content = <ShowcaseStrip onSubmit={() => undefined} />) {
  const client = new QueryClient();
  const apps = Array.from({ length: count }, (_, index) => ({
    id: String(index), name: `Site ${index}`, publicUrl: `https://site-${index}.example.test`,
  }));
  client.setQueryData(["gallery"], apps);
  client.setQueryData(["projects"], [{ id: "private", name: "Private project" }]);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <RouterContextProvider router={createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() })}>
        {content}
      </RouterContextProvider>
    </QueryClientProvider>,
  );
}

test("the landing page opens with a prompt box and eight examples when the public gallery is empty", () => {
  const html = renderLanding(0);
  expect(html).toContain("Web app");
  expect(html).not.toContain("Mobile web");
  expect(html).not.toContain("Video site");
  expect(html).toContain('aria-label="Describe your app"');
  expect(html).toContain('aria-label="Build app"');
  expect(html).not.toContain('aria-label="Pause website previews"');
  expect(html.match(/data-spoke=/g)).toHaveLength(8);
  expect(html).not.toContain("Private project");
});

test("published websites fill preview slots with isolated links and demos fill remaining slots", () => {
  const html = renderLanding(3);
  expect(html.match(/data-spoke=/g)).toHaveLength(8);
  expect(html.match(/sandbox="allow-scripts"/g)).toHaveLength(3);
  expect(html.match(/referrerPolicy="no-referrer"/gi)).toHaveLength(3);
  expect(html).toContain('href="https://site-2.example.test"');
  expect(html).not.toContain("Private project");
});

test("every site in a full public gallery gets a slot", () => {
  const html = renderLanding(12);
  expect(html.match(/data-spoke=/g)).toHaveLength(12);
  expect(html.match(/<iframe/g)).toHaveLength(12);
  expect(html).not.toContain("/showcase/");
});

test("the capability list starts on its integration preview", () => {
  const html = renderToStaticMarkup(<Capabilities />);
  expect(html).toContain("Build websites and web apps");
  expect(html).toContain("Work with AI agents");
  expect(html).toContain("Connect your tools");
  expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
  expect(html.match(/role="switch"/g)).toHaveLength(5);
  expect(html).not.toContain('aria-label="Pause integration scrolling"');
  expect(html).not.toContain("data-paused");
  expect(html.match(/animation-duration:20s/g)).toHaveLength(5);
  for (const delay of [-16, -12, -8, -4, 0]) {
    expect(html).toContain(`animation-delay:${delay}s`);
  }
});

test("the project wall shows six examples and links only to public projects", () => {
  const html = renderLanding(1, <WorkspacePreviewSection />);
  expect(html).toContain('id="workspace"');
  expect(html).not.toContain("Pause project gallery");
  expect(html).toContain('id="work-title" aria-label="Built with Loveable2.0"');
  expect(html.match(/ hover:\[animation-play-state:paused\]/g)).toHaveLength(3);
  expect(html).not.toContain("group-hover:[animation-play-state:paused]");
  expect(new Set(html.match(/animation-duration:[\d.]+s/g)).size).toBe(3);
  expect(html.match(/animation-delay:-[\d.e-]+s/g)).toHaveLength(3);
  expect(html).toContain("animate-marquee-up");
  expect(html).toContain("animate-marquee-down");
  expect(new Set(html.match(/\/showcase\/[\w-]+\.webp/g)).size).toBe(6);
  expect(html).toContain('href="https://site-0.example.test"');
  expect(html).not.toContain("Private project");
  expect(html).not.toContain("See live");
});

test("the public page opens with a skippable intro and no template catalog", () => {
  const html = renderLanding(0, <LandingPage onGetStartedClick={() => undefined} />);
  expect(html).toContain('aria-label="Skip introduction"');
  expect(html).toContain("data-intro-bar");
  expect(html).not.toContain("#templates");
  expect(html).not.toContain('id="templates"');
});

test("models show the provider grid and platform keeps its project preview", () => {
  const html = renderLanding(0, <LandingPage onGetStartedClick={() => undefined} />);
  const models = html.match(/<section id="how"[^>]*>.*?<\/section>/s)?.[0] ?? "";
  const platform = html.match(/<section id="platform"[^>]*>.*?<\/section>/s)?.[0] ?? "";
  expect(models).toContain("Every frontier model,");
  expect(models).toContain("Parallel agents on Standard and above");
  expect(models).toContain("md:grid-cols-3");
  expect(models).toContain("xl:grid-cols-2");
  expect(models).toContain("App built on");
  expect(models).toContain("stroke-emerald-400");
  expect(models).toContain("fill-orange-400");
  expect(models).toContain("linearGradient");
  expect(models).toContain('href="#pricing"');
  expect(platform).toContain("Agent chat beside a live home energy dashboard");
  expect(platform).toContain('href="#top"');
  for (const section of [models, platform]) {
    expect(section.match(/<li\b/g)).toHaveLength(6);
  }
  expect(models.match(/<svg\b/g)?.length).toBeGreaterThanOrEqual(6);
  expect(platform).not.toContain("<svg");
  expect(platform.match(/<img /g)).toHaveLength(4);
  expect(platform).toContain("lg:grid-cols-4");
  expect(platform).toContain("lg:row-span-2");
});

test("pricing shares public labels and estimates across signup and upgrade", () => {
  const landing = renderToStaticMarkup(<PlanComparison kind="landing" onStart={() => undefined} />);
  const upgrade = renderToStaticMarkup(
    <PlanComparison kind="upgrade" currentPlan="GO" isPending={false} onSelect={() => undefined} />,
  );
  for (const markup of [landing, upgrade]) {
    for (const text of ["Free", "Go", "Standard", "Max", "$29", "₹2,678", "$79", "₹7,294"]) {
      expect(markup).toContain(text);
    }
    expect(markup).not.toContain("PRO");
    expect(markup.match(/role="switch"/g)).toHaveLength(2);
    expect(markup).toContain("Annual pricing for Standard");
    expect(markup).toContain("Annual pricing for Max");
  }
  expect(upgrade).toContain("Current plan");
  expect(upgrade).toContain("Standard building balance");
  expect(upgrade).toContain("$450");
  expect(landing).not.toContain("<select");
});
