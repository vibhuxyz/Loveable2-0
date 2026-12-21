import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LayoutGrid } from "lucide-react";
import { AppHeader } from "@/app/layouts/AppHeader";
import { Composer, Library } from "@/features/dashboard/home";
import { useProjects } from "@/features/projects/hooks/useProjects";

const CreateModal = lazy(() => import("@/features/dashboard/components/CreateProjectModal").then((module) => ({ default: module.CreateProjectModal })));

function HomeTabs() {
  const recent = useProjects().data?.[0];
  return (
    <nav className="flex min-w-0 items-end gap-3 self-stretch text-xs font-semibold">
      <Link to="/" aria-current="page" className="flex h-9 items-center gap-1 rounded-t-lg bg-blue-600/80 px-3 text-white">
        <LayoutGrid size={14} /> Home
      </Link>
      {recent && <Link to="/p/$projectId" params={{ projectId: recent.id }} search={{ view: "settings" }}
        className="mb-2 max-w-[32vw] truncate text-slate-800 hover:underline sm:max-w-64">•　{recent.name}</Link>}
    </nav>
  );
}

export function DashboardPage() {
  const [isOpen, setOpen] = useState(false);
  return (
    <div className="dashboard-home h-full overflow-y-auto">
      <div className="dashboard-sky">
        <AppHeader homeTabs={<HomeTabs />} />
        <Composer openTools={() => setOpen(true)} />
      </div>
      <Library />
      {isOpen && <Suspense><CreateModal isOpen onClose={() => setOpen(false)} /></Suspense>}
    </div>
  );
}
