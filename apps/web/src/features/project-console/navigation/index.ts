import { Activity, Database, KeyRound, LayoutDashboard, Plug, Settings } from "lucide-react";

export const CONSOLE_TABS = [
  { id: "console", slug: "overview", label: "Overview", icon: LayoutDashboard, detail: "Preview, edit and publish your app" },
  { id: "connectors", slug: "connectors", label: "Connectors", icon: Plug, detail: "See and add app connections" },
  { id: "environment", slug: "services", label: "Services", icon: Activity, detail: "Check connected services" },
  { id: "databases", slug: "databases", label: "Databases", icon: Database, detail: "Explore your app’s data" },
  { id: "secrets", slug: "secrets", label: "Secrets", icon: KeyRound, detail: "Manage environment variables" },
  { id: "settings", slug: "settings", label: "Settings", icon: Settings, detail: "Project details" },
] as const;

export type ConsoleTab = (typeof CONSOLE_TABS)[number]["id"];

export function parseConsoleTab(value: unknown) {
  return CONSOLE_TABS.find(({ id }) => id === value)?.id;
}

export type ProjectView = "editor" | ConsoleTab;

export function parseProjectSection(section: string | undefined): ProjectView | undefined {
  if (section === undefined) return "editor";
  return CONSOLE_TABS.find(({ slug }) => slug === section)?.id;
}

export function projectLink(projectId: string, view: ProjectView) {
  const section = CONSOLE_TABS.find(({ id }) => id === view)?.slug;
  return { to: "/projects/$projectId/{-$section}", params: { projectId, section } } as const;
}

export function viewLabel(view: ProjectView): string {
  return CONSOLE_TABS.find(({ id }) => id === view)?.label ?? "Editor";
}
