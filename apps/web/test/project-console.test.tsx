import { expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { environmentKeys, integrationKeys } from "@/features/environment/hooks";
import { parseConsoleTab, ProjectConsoleView, type ConsoleTab } from "@/features/project-console";
import type { Project } from "@/features/projects/schemas/projectSchemas";

const PROJECT: Project = {
  id: "example", name: "Example", templateId: "vite-react", starterId: null,
  previewUrl: null, hasProductionDeployment: false, status: "READY",
  createdAt: "2026-12-01T08:00:00.000Z",
};

const DESTINATIONS = {
  console: "App preview",
  settings: "Manage project",
  connectors: "App connections",
  environment: "Services &amp; integrations in development",
  databases: "Frontend-Only Project Template",
  secrets: "Add Variable",
} satisfies Record<ConsoleTab, string>;

async function renderConsole(activeTab: ConsoleTab, project = PROJECT, client = new QueryClient()) {
  client.setQueryData(["vercel-status"], { connected: project.hasProductionDeployment });
  client.setQueryData(environmentKeys.overview(PROJECT.id, "development"), (existing: unknown) => existing ?? {
    environment: "development", vercel: { connected: false }, integrations: [], variables: [],
  });
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree: createRootRoute(), history });
  await router.load();
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <RouterContextProvider router={router}>
        <ProjectConsoleView activeTab={activeTab} projectName={project.name} project={project}
          onSelectTab={() => undefined} onOpenSandbox={() => undefined} />
      </RouterContextProvider>
    </QueryClientProvider>,
  );
}

const SECTION_SLUGS: Readonly<Record<string, string>> = { console: "overview", environment: "services" };

for (const [id, title] of Object.entries(DESTINATIONS)) {
  test(`project console renders ${id} with navigation`, async () => {
    const tab = parseConsoleTab(id);
    if (!tab) throw new Error(`Unrecognized section ${id}`);
    const html = await renderConsole(tab);
    expect(html).toContain(title);
    expect(html).toContain("data-console-theme");
    expect(html).toContain('aria-label="Project section"');
    for (const section of Object.keys(DESTINATIONS)) {
      expect(html).toContain(`<option value="${section}"`);
      expect(html).toContain(`href="/projects/example/${SECTION_SLUGS[section] ?? section}"`);
    }
    expect(html).not.toContain("Live &amp; Deployed");
    expect(html).not.toContain("Webhooks");
  });
}

test("overview separates the app preview from publishing", async () => {
  const html = await renderConsole("console");
  for (const label of ["Not published", "Resume Building", "Set up publishing", "App preview"]) {
    expect(html).toContain(label);
  }
  const content = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  expect(content).toContain("App preview");
  for (const label of ["Quick Actions", "App Health", "Commits", "Codebase Files", "Secrets", "Databases"]) {
    expect(content).not.toContain(label);
  }
});

test("a published app has an interactive preview and a publish action", async () => {
  const html = await renderConsole("console", {
    ...PROJECT, hasProductionDeployment: true, previewUrl: "https://preview.example.test",
  });
  expect(html).toContain("Published");
  expect(html).toContain("Open preview");
  expect(html).toContain('src="https://preview.example.test"');
  expect(html).not.toContain("pointer-events-none");
  expect(html).not.toContain("Set up publishing");
});

test("connections group linked services and exclude unlinked account hosting", async () => {
  const client = new QueryClient();
  client.setQueryData(integrationKeys.catalog(PROJECT.id), {
    configurations: [
      { environment: "preview", provider: "email", status: "verified" },
      { environment: "development", provider: "email", status: "connected" },
      { environment: "production", provider: "cloudinary", status: "test_failed" },
      { environment: "development", provider: "razorpay", status: "missing" },
    ],
  });
  for (const environment of ["preview", "production"] as const) {
    client.setQueryData(environmentKeys.overview(PROJECT.id, environment), {
      environment, vercel: { connected: true, vercelProjectId: null },
      database: { source: "APPWRIGHT" }, integrations: [],
    });
  }
  const html = await renderConsole("connectors", PROJECT, client);
  expect(html.match(/Brevo/g)).toHaveLength(1);
  expect(html).toContain("Development · Connected");
  expect(html).toContain("Preview · Connected");
  expect(html).toContain("Production · Needs attention");
  expect(html).toContain("MongoDB");
  expect(html).not.toContain("Vercel hosting");
  expect(html).not.toContain("Razorpay");
  expect(html).not.toContain("Search integrations");
  expect(html).toContain("Add a connection");
});

test("project keys only show the generated session secret when sign-in is required", async () => {
  const client = new QueryClient();
  const key = environmentKeys.overview(PROJECT.id, "development");
  const generated = {
    key: "AUTH_SECRET", isSecret: true, environment: "development", required: true,
    description: "Signs session tokens. Generated by Loveable2.0; never hard-code a fallback.",
  };
  const overview = {
    environment: "development", vercel: { connected: false }, integrations: [], variables: [generated],
  };
  client.setQueryData(key, overview);
  expect(await renderConsole("secrets", PROJECT, client)).not.toContain("AUTH_SECRET");
  client.setQueryData(key, { ...overview, integrations: [{ provider: "auth", required: true }] });
  expect(await renderConsole("secrets", PROJECT, client)).toContain("AUTH_SECRET");
  client.setQueryData(key, { ...overview, variables: [{ ...generated, description: null }] });
  expect(await renderConsole("secrets", PROJECT, client)).toContain("AUTH_SECRET");
});
