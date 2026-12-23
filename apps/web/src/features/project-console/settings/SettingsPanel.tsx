import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/features/projects/schemas/projectSchemas";
import { CONSOLE_TABS, type ConsoleTab } from "../navigation";
import "./settings.css";

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

interface Props {
  children?: ReactNode;
  project?: Project;
  onSelect: (section: ConsoleTab) => void;
}

function ProjectDetails({ project }: { project: Project }) {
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
    <dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:px-8 sm:py-6 md:grid-cols-3">
      {details.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-medium text-zinc-600">{label}</dt>
          <dd className="mt-1 text-sm font-medium wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SettingsPanel({ children, project, onSelect }: Props) {
  return (
    <section data-settings-panel className="min-h-full px-4 pt-10 pb-12 sm:px-8 sm:pt-14">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-7 text-center text-3xl font-semibold tracking-tight text-white drop-shadow-sm sm:text-4xl">
          Project settings
        </h1>
        <div className="overflow-hidden rounded-3xl border-4 border-sky-50 bg-white shadow-sm">
          {project ? (
            <>
              {children}
              <ProjectDetails project={project} />
            </>
          ) : <p role="status" className="p-6">Loading project settings…</p>}
        </div>
        <h2 className="mt-8 mb-4 text-lg font-semibold tracking-tight">Manage project</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {CONSOLE_TABS.filter(({ id }) => id !== "settings").map(({ id, label: title, icon: Icon, detail }) => (
            <button key={id} type="button" onClick={() => onSelect(id)} disabled={!project}
              className="group flex items-center gap-4 rounded-2xl border border-zinc-200/80 bg-white p-4 text-left shadow-xs hover:border-blue-300 hover:shadow-sm focus-visible:outline-blue-700 disabled:opacity-60 sm:p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sky-50 text-blue-700 group-hover:bg-blue-100">
                <Icon size={20} />
              </span>
              <span className="flex-1 text-sm font-semibold">{title}
                <span className="mt-1 block text-xs font-normal text-zinc-600">{detail}</span>
              </span>
              <ArrowUpRight size={17} className="text-zinc-500 group-hover:text-blue-700" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
