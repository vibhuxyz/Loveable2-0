import { createRootRoute, createRoute, createRouter, lazyRouteComponent, redirect } from "@tanstack/react-router";
import { RootLayout } from "@/app/layouts/RootLayout";
import { DashboardPage } from "@/routes/DashboardPage";
import { OpsPage } from "@/routes/OpsPage";
import { parseConsoleTab, type ConsoleTab } from "@/features/project-console";
import { ProjectPage } from "@/routes/ProjectPage";
import { SectionCatalogRoute } from "@/routes/SectionCatalogRoute";

const rootRoute = createRootRoute({ component: RootLayout });

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: DashboardPage,
});

const dashboardRedirectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});

interface ProjectSearch {
  view?: "editor" | ConsoleTab;
}

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/p/$projectId",
  validateSearch: (search: Record<string, unknown>): ProjectSearch => ({
    view: search.view === "editor" ? "editor" : parseConsoleTab(search.view),
  }),
  component: () => {
    const { projectId } = projectRoute.useParams();
    const search = projectRoute.useSearch();
    return <ProjectPage projectId={projectId} initialView={search.view} />;
  },
});

const sectionCatalogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/sections",
  component: SectionCatalogRoute,
});

const opsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/ops",
  component: OpsPage,
});

const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin",
  component: lazyRouteComponent(() => import("@/routes/AdminPage"), "AdminPage"),
});

const routeTree = rootRoute.addChildren([
  dashboardRoute,
  dashboardRedirectRoute,
  projectRoute,
  sectionCatalogRoute,
  opsRoute,
  adminRoute,
]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
