import { ArrowUpRight, Database, KeyRound, LayoutDashboard, Plug } from "lucide-react";
import type { Project } from "@/features/projects/schemas/projectSchemas";

const SECTIONS = [
  { id: "overview", title: "Overview", icon: LayoutDashboard, detail: "Preview, activity and health" },
  { id: "connectors", title: "Connectors", icon: Plug, detail: "Manage connected services" },
  { id: "databases", title: "Databases", icon: Database, detail: "Explore your app’s data" },
  { id: "environment", title: "Secrets", icon: KeyRound, detail: "Manage environment variables" },
] as const;
const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

interface Props {
  project?: Project;
  onSelect: (section: string) => void;
}

export function SettingsPanel({ project, onSelect }: Props) {
  if (!project) return <p role="status" className="p-6">Loading project settings…</p>;
  const created = Date.parse(project.createdAt);
  const details = [
    ["Project ID", project.id],
    ["Created", Number.isFinite(created) ? DATE.format(created) : "Unknown"],
    ["Template", project.templateId],
    ["Starter", project.starterId ?? "Blank"],
    ["Status", project.status.toLowerCase()],
    ["Production", project.hasProductionDeployment ? "Published" : "Unpublished"],
  ] as const;
  return (
    <section className="max-w-5xl p-5 sm:p-8">
      <h2 className="text-xl font-semibold">Project settings</h2>
      <dl className="my-5 grid gap-5 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-2">
        {details.map(([label, value]) => (
          <div key={label}><dt className="text-xs text-foreground-secondary">{label}</dt>
            <dd className="mt-1 text-sm break-all">{value}</dd></div>
        ))}
      </dl>
      <div className="grid gap-3 sm:grid-cols-2">
        {SECTIONS.map(({ id, title, icon: Icon, detail }) => (
          <button key={id} type="button" onClick={() => onSelect(id)}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-4 text-left hover:bg-surface">
            <Icon className="size-5 shrink-0 text-lime" />
            <span className="flex-1 text-sm font-medium">{title}<span className="block text-xs text-foreground-secondary">{detail}</span></span>
            <ArrowUpRight size={15} />
          </button>
        ))}
      </div>
    </section>
  );
}
