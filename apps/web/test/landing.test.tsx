import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { Capabilities } from "@/features/landing/capabilities";
import { ShowcaseStrip } from "@/features/landing/components/ShowcaseStrip";

function renderHero(count: number) {
  const client = new QueryClient();
  const apps = Array.from({ length: count }, (_, index) => ({
    id: String(index), name: `Site ${index}`, publicUrl: `https://site-${index}.example.test`,
  }));
  client.setQueryData(["gallery"], apps);
  client.setQueryData(["projects"], [{ id: "private", name: "Private project" }]);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <ShowcaseStrip onSubmit={() => undefined} />
    </QueryClientProvider>,
  );
}

test("the landing page opens with a prompt box and eight examples when the public gallery is empty", () => {
  const html = renderHero(0);
  expect(html).toContain("Web app");
  expect(html).not.toContain("Mobile web");
  expect(html).not.toContain("Video site");
  expect(html).toContain('aria-label="Describe your app"');
  expect(html).toContain('aria-label="Build app"');
  expect(html).toContain('aria-label="Pause website previews"');
  expect(html.match(/data-spoke=/g)).toHaveLength(8);
  expect(html).not.toContain("Private project");
});

test("published websites fill preview slots with isolated links and demos fill remaining slots", () => {
  const html = renderHero(3);
  expect(html.match(/data-spoke=/g)).toHaveLength(8);
  expect(html.match(/sandbox="allow-scripts"/g)).toHaveLength(3);
  expect(html.match(/referrerPolicy="no-referrer"/gi)).toHaveLength(3);
  expect(html).toContain('href="https://site-2.example.test"');
  expect(html).not.toContain("Private project");
});

test("every site in a full public gallery gets a slot", () => {
  const html = renderHero(12);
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
  expect(html).toContain('aria-label="Pause integration scrolling"');
  expect(html).toContain('data-paused="false"');
  expect(html.match(/animation-duration:20s/g)).toHaveLength(5);
  for (const delay of [-16, -12, -8, -4, 0]) {
    expect(html).toContain(`animation-delay:${delay}s`);
  }
});
