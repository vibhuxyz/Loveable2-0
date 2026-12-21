import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { Composer, Library } from "@/features/dashboard/home";
import { SettingsPanel } from "@/features/project-console/settings";
import { projectsQueryKey } from "@/features/projects/hooks/useProjects";
import type { Project } from "@/features/projects/schemas/projectSchemas";

const APP: Project = {
  id: "home-1", name: "Ghar Ka Naksha", templateId: "nextjs-fullstack", starterId: null,
  previewUrl: "https://preview.example.test", hasProductionDeployment: true, status: "READY",
  createdAt: "2026-12-01T08:00:00.000Z",
};

async function render(projects: readonly Project[]) {
  const client = new QueryClient();
  client.setQueryData(projectsQueryKey, projects);
  const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load();
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <RouterContextProvider router={router}>
        <Composer openTools={() => undefined} />
        <Library />
      </RouterContextProvider>
    </QueryClientProvider>,
  );
}

test("signed-in home links each project to its own settings and editor", async () => {
  const html = await render([APP, { ...APP, id: "cafe", name: "Bean Lane", previewUrl: null }]);
  for (const id of [APP.id, "cafe"]) {
    expect(html).toContain(`href="/p/${id}?view=settings"`);
    expect(html).toContain(`href="/p/${id}?view=editor"`);
  }
  expect(html).toContain("Ghar Ka Naksha");
  expect(html).toContain("Bean Lane");
  expect(html.match(/<iframe/g)).toHaveLength(1);
  expect(html).toContain("Published");
  expect(html).toContain("All (2)");
});

test("empty accounts can start from a prompt", async () => {
  const html = await render([]);
  expect(html).toContain("Your first app will appear here");
  expect(html).toContain("Describe your app");
  expect(html).toContain("Digital menu for a coffee shop");
  expect(html).not.toContain("Ghar Ka Naksha");
});

test("settings show persisted project details and management controls", () => {
  const html = renderToStaticMarkup(<SettingsPanel project={APP} onSelect={() => undefined} />);
  for (const label of [APP.id, APP.templateId, "Published", "Overview", "Connectors", "Databases", "Secrets"]) {
    expect(html).toContain(label);
  }
});
