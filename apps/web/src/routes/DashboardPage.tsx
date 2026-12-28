import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LayoutGrid } from "lucide-react";
import { AppHeader } from "@/app/layouts/AppHeader";
import { Composer, Library } from "@/features/dashboard/home";
import { useProjects } from "@/features/projects/hooks/useProjects";
import { projectLink } from "@/features/project-console";

const CreateModal = lazy(() => import("@/features/dashboard/components/CreateProjectModal").then((module) => ({ default: module.CreateProjectModal })));

function HomeTabs() {
  const recent = useProjects().data?.[0];
  return (
    <nav className="flex min-w-0 items-end gap-3 self-stretch text-xs font-semibold">
      <Link to="/" aria-current="page" className="flex h-9 items-center gap-1 rounded-t-lg bg-blue-600/80 px-3 text-white">
        <LayoutGrid size={14} /> Home
      </Link>
      {recent && <Link {...projectLink(recent.id, "settings")}
        className="mb-2 max-w-[32vw] truncate text-slate-800 hover:underline sm:max-w-64"><span aria-hidden="true" className="mr-2">•</span>{recent.name}</Link>}
    </nav>
  );
}

export function DashboardPage() {
  const [setupPrompt, setSetupPrompt] = useState<string | null>(null);
  return (
    <div data-dashboard-home className="h-full overflow-y-auto">
      <div data-dashboard-sky>
        <AppHeader homeTabs={<HomeTabs />} />
        <Composer openTools={setSetupPrompt} />
      </div>
      <Library />
      {setupPrompt !== null && (
        <Suspense fallback={<p role="status">Loading project setup…</p>}>
          <CreateModal isOpen prompt={setupPrompt} onClose={() => setSetupPrompt(null)} />
        </Suspense>
      )}
    </div>
  );
}
