import { Activity, Database, KeyRound, LayoutDashboard, Plug, Settings } from "lucide-react";

export const CONSOLE_TABS = [
  { id: "console", label: "Overview", icon: LayoutDashboard, detail: "Preview, edit and publish your app" },
  { id: "connectors", label: "Connectors", icon: Plug, detail: "See and add app connections" },
  { id: "environment", label: "Services", icon: Activity, detail: "Check connected services" },
  { id: "databases", label: "Databases", icon: Database, detail: "Explore your app’s data" },
  { id: "secrets", label: "Secrets", icon: KeyRound, detail: "Manage environment variables" },
  { id: "settings", label: "Settings", icon: Settings, detail: "Project details" },
] as const;

export type ConsoleTab = (typeof CONSOLE_TABS)[number]["id"];

export function parseConsoleTab(value: unknown) {
  return CONSOLE_TABS.find(({ id }) => id === value)?.id;
}
