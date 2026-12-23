import { useNavigate } from "@tanstack/react-router";
import { useProject, useProjects } from "@/features/projects/hooks/useProjects";
import { ProjectWorkspace } from "@/features/workspace";
import { ProjectConsoleView, type ConsoleTab } from "@/features/project-console";
import { DeployPreflightHost } from "@/features/deployments";
import "@/app/layouts/project-theme.css";

export function ProjectPage({
  projectId,
  initialView,
}: {
  projectId: string;
  initialView?: "editor" | ConsoleTab;
}) {
  const navigate = useNavigate();
  const viewMode = initialView ?? "editor";
  const openView = (view: "editor" | ConsoleTab) =>
    navigate({ to: "/p/$projectId", params: { projectId }, search: { view } });

  const { data: singleProject, error } = useProject(projectId);
  const { data: projects } = useProjects();

  const currentProject = singleProject ?? projects?.find((p) => p.id === projectId);
  const projectName = currentProject?.name ?? projectId;
  if (viewMode !== "editor" && !currentProject) {
    return error ? <p role="alert" className="p-6">{error.message} <a href="/" className="underline">All apps</a></p>
      : <p role="status" className="p-6">Loading project…</p>;
  }

  return (
    <>
      {viewMode === "editor" || !currentProject ? (
        <ProjectWorkspace
          projectId={projectId}
          onOpenConsole={() => void openView("console")}
        />
      ) : (
        <ProjectConsoleView
          key={projectId + viewMode}
          activeTab={viewMode}
          onSelectTab={(tab) => void openView(tab)}
          projectName={projectName}
          project={currentProject}
          onOpenSandbox={() => void openView("editor")}
        />
      )}
      <DeployPreflightHost />
    </>
  );
}
