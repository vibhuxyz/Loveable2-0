import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AppWindow, Ellipsis, Hammer, Laptop, LayoutGrid, Radio, Search } from "lucide-react";
import { useProjects } from "@/features/projects/hooks/useProjects";
import type { Project } from "@/features/projects/schemas/projectSchemas";

const DeleteModal = lazy(() => import("@/features/projects/components/DeleteProjectModal").then((module) => ({ default: module.DeleteProjectModal })));
const FILTERS = [
  { label: "All", icon: LayoutGrid, matches: () => true },
  { label: "Apps", icon: Laptop, matches: (project: Project) => project.status === "READY" },
  { label: "Published", icon: Radio, matches: (project: Project) => project.hasProductionDeployment },
  { label: "Building", icon: Hammer, matches: (project: Project) => ["BUILDING", "PROVISIONING"].includes(project.status) },
] as const;
const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const PAGE_SIZE = 20;

function Thumbnail({ project }: { project: Project }) {
  const url = project.previewUrl;
  return (
    <span aria-hidden="true" className="pointer-events-none grid aspect-[8/5] w-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-black/5 bg-white shadow-xs sm:w-36">
      {url && /^https?:\/\//i.test(url) ? (
        <span className="relative size-full overflow-hidden">
          <iframe src={url} title={project.name} loading="lazy" sandbox="allow-scripts" tabIndex={-1}
            className="absolute top-0 left-0 h-[1000%] w-[1000%] origin-top-left scale-10 border-0" />
        </span>
      ) : (
        <span className="grid size-full place-items-center bg-linear-to-br from-sky-100 via-white to-indigo-100 text-sky-800">
          <AppWindow size={28} />
        </span>
      )}
    </span>
  );
}

function ProjectRow({ project, remove }: { project: Project; remove: () => void }) {
  const params = { projectId: project.id };
  const created = Date.parse(project.createdAt);
  return (
    <li className="relative flex items-center gap-2 rounded-2xl p-2 hover:bg-white focus-within:bg-white">
      <Link to="/p/$projectId" params={params} search={{ view: "settings" }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl sm:gap-4">
        <Thumbnail project={project} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{project.name}</span>
          <span className="mt-1 block text-xs text-zinc-600">
            {Number.isFinite(created) && <time dateTime={project.createdAt}>Created {DATE.format(created)}</time>}
            {project.hasProductionDeployment && " · Published"}
            {project.status !== "READY" && " · " + project.status.toLowerCase()}
          </span>
        </span>
      </Link>
      <details className="relative" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }} onKeyDown={(event) => { if (event.key === "Escape") event.currentTarget.open = false; }}>
        <summary aria-label={`Actions for ${project.name}`} className="grid size-9 cursor-pointer list-none place-items-center rounded-full hover:bg-black/5">
          <Ellipsis size={17} />
        </summary>
        <div className="absolute right-0 z-10 grid w-40 rounded-xl border border-black/5 bg-white p-2 text-sm shadow-lg">
          <Link to="/p/$projectId" params={params} search={{ view: "editor" }} className="rounded-lg p-2 hover:bg-zinc-100">Open editor</Link>
          <button onClick={remove} className="rounded-lg p-2 text-left text-red-700 hover:bg-red-50">Delete project</button>
        </div>
      </details>
    </li>
  );
}

function ProjectRows({ projects }: { projects: Project[] }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [deleting, setDeleting] = useState<Project | null>(null);
  if (!projects.length) return <p className="text-center text-sm text-zinc-500">No matching apps.</p>;
  return (
    <>
      <ul className="space-y-2">
        {projects.slice(0, limit).map((project) => (
          <ProjectRow key={project.id} project={project} remove={() => setDeleting(project)} />
        ))}
      </ul>
      {projects.length > limit && (
        <button className="mx-auto block p-3 text-sm" onClick={() => setLimit(limit + PAGE_SIZE)}>Show more ({projects.length - limit})</button>
      )}
      {deleting && <Suspense><DeleteModal isOpen project={deleting} onClose={() => setDeleting(null)} /></Suspense>}
    </>
  );
}

export function Library() {
  const { data, isPending, error, refetch } = useProjects();
  const [filter, setFilter] = useState<typeof FILTERS[number]>(FILTERS[0]);
  const [query, setQuery] = useState("");
  if (isPending) return <p role="status" className="text-center">Loading your apps…</p>;
  if (error) return <p role="alert" className="text-center">{error.message} <button className="underline" onClick={() => void refetch()}>Retry</button></p>;
  const projects = data.filter((project) => filter.matches(project) && project.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section aria-label="Your apps" className="mx-auto max-w-2xl px-2 pt-5 pb-36 sm:px-8">
      <div className="mx-auto mb-5 flex w-fit max-w-full rounded-full border border-black/5 bg-zinc-100 p-1">
        {FILTERS.map((item) => (
          <button key={item.label} aria-pressed={item === filter} onClick={() => setFilter(item)}
            className="flex items-center gap-1 rounded-full px-2 py-2 text-xs text-zinc-600 aria-pressed:bg-white aria-pressed:text-zinc-950 aria-pressed:shadow-sm sm:px-4">
            <item.icon className="hidden size-4 min-[390px]:block" />{item.label}{item.label === "All" && ` (${data.length})`}
          </button>
        ))}
      </div>
      {data.length > 1 && (
        <label className="mx-2 mb-4 flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2">
          <Search size={15} /><input type="search" aria-label="Search apps" placeholder="Search apps" value={query} maxLength={100}
            onChange={(event) => setQuery(event.target.value)} className="w-full text-sm" />
        </label>
      )}
      {data.length ? <ProjectRows key={filter.label + query} projects={projects} /> : <p className="text-center text-sm text-zinc-600">Your first app will appear here.</p>}
    </section>
  );
}
