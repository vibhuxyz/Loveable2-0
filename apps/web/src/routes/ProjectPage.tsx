import { Link, useNavigate } from "@tanstack/react-router";
import { useProject, useProjects } from "@/features/projects/hooks/useProjects";
import { ProjectWorkspace } from "@/features/workspace";
import { ProjectConsoleView, projectLink, viewLabel, type ProjectView } from "@/features/project-console";
import { DeployPreflightHost } from "@/features/deployments";
import { useDocumentTitle } from "@/shared/hooks";
import "@/app/layouts/project-theme.css";

export function ProjectPage({
  projectId,
  view: viewMode,
}: {
  projectId: string;
  view: ProjectView;
}) {
  const navigate = useNavigate();
  const openView = (view: ProjectView) => navigate(projectLink(projectId, view));

  const { data: singleProject, error } = useProject(projectId);
  const { data: projects } = useProjects();

  const currentProject = singleProject ?? projects?.find((p) => p.id === projectId);
  const projectName = currentProject?.name ?? projectId;
  useDocumentTitle(currentProject ? `${viewLabel(viewMode)} · ${currentProject.name}` : undefined);
  if (viewMode !== "editor" && !currentProject) {
    return error ? <p role="alert" className="p-6">{error.message} <Link to="/" className="underline">All apps</Link></p>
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
