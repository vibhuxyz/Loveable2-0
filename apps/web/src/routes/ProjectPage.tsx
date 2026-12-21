import { useNavigate } from "@tanstack/react-router";
import { useProject, useProjects } from "@/features/projects/hooks/useProjects";
import { ProjectWorkspace } from "@/features/workspace";
import { ProjectConsoleView } from "@/features/project-console";
import { DeployPreflightHost } from "@/features/deployments";

export function ProjectPage({
  projectId,
  initialView,
}: {
  projectId: string;
  initialView?: "editor" | "console" | "settings";
}) {
  const navigate = useNavigate();
  const viewMode = initialView ?? "editor";
  const openView = (view: "editor" | "console") =>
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
      {viewMode === "editor" ? (
        <ProjectWorkspace
          projectId={projectId}
          onOpenConsole={() => void openView("console")}
        />
      ) : (
        <ProjectConsoleView
          key={projectId + viewMode}
          initialTab={viewMode === "settings" ? "settings" : "overview"}
          projectName={projectName}
          project={currentProject}
          onOpenSandbox={() => void openView("editor")}
        />
      )}
      <DeployPreflightHost />
    </>
  );
}
