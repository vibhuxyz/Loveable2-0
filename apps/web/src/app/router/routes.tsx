import { createRootRoute, createRoute, createRouter, lazyRouteComponent, redirect } from "@tanstack/react-router";
import { RootLayout } from "@/app/layouts/RootLayout";
import { AUTH_PATHS } from "@/features/auth/constants";
import { parseConsoleTab, parseProjectSection, projectLink } from "@/features/project-console";
import { DashboardPage } from "@/routes/DashboardPage";
import { NotFoundPage } from "@/routes/NotFoundPage";
import { OpsPage } from "@/routes/OpsPage";
import { ProjectPage } from "@/routes/ProjectPage";
import { SectionCatalogRoute } from "@/routes/SectionCatalogRoute";

const rootRoute = createRootRoute({ component: RootLayout, notFoundComponent: NotFoundPage });

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: DashboardPage,
});

const dashboardRedirectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: AUTH_PATHS.login,
});

const signUpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: AUTH_PATHS.register,
});

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/projects/$projectId/{-$section}",
  beforeLoad: ({ params }) => {
    if (!parseProjectSection(params.section)) {
      throw redirect({ ...projectLink(params.projectId, "editor"), replace: true });
    }
  },
  component: () => {
    const { projectId, section } = projectRoute.useParams();
    return <ProjectPage projectId={projectId} view={parseProjectSection(section) ?? "editor"} />;
  },
});

const legacyProjectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/p/$projectId",
  validateSearch: (search: Record<string, unknown>) => ({ view: parseConsoleTab(search.view) }),
  beforeLoad: ({ params, search }) => {
    throw redirect({ ...projectLink(params.projectId, search.view ?? "editor"), replace: true });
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
  signInRoute,
  signUpRoute,
  projectRoute,
  legacyProjectRoute,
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
