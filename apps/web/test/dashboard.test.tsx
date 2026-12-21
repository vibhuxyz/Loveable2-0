import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { pendingPromptStore } from "@/features/agent/pending-prompt";
import { DashboardPage } from "@/routes/DashboardPage";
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
        <DashboardPage />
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
  expect(html).toContain("Start with one prompt.");
  expect(html).toContain("User menu");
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

test("the first build prompt is delivered once and only to its new project", () => {
  const store = pendingPromptStore.getState();
  const pending = { projectId: APP.id, prompt: "Build my home planning website" };
  store.request(pending);
  expect(store.take("other", pending)).toBeUndefined();
  expect(store.take(APP.id, pending)).toBe(pending.prompt);
  expect(store.take(APP.id, pending)).toBeUndefined();
});

test("a stale editor effect cannot consume a newer build request", () => {
  const store = pendingPromptStore.getState();
  const first = { projectId: APP.id, prompt: "First" };
  const next = { projectId: APP.id, prompt: "Next" };
  store.request(first);
  store.request(next);
  expect(store.take(APP.id, first)).toBeUndefined();
  expect(store.take(APP.id, next)).toBe(next.prompt);
});
