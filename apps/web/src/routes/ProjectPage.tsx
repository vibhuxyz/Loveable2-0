import { useNavigate } from "@tanstack/react-router";
import { usePendingPromptStore } from "@/features/agent/pending-prompt";
import { useProject, useProjects } from "@/features/projects/hooks/useProjects";
import { ProjectWorkspace } from "@/features/workspace";
import { ProjectConsoleView } from "@/features/project-console";
import { DeployPreflightHost } from "@/features/deployments";

export function ProjectPage({
  projectId,
  initialView,
}: {
  projectId: string;
  initialView?: "editor" | "console";
}) {
  const navigate = useNavigate();
  const pendingPrompt = usePendingPromptStore((state) => state.pending);
  const viewMode = pendingPrompt || initialView !== "console" ? "editor" : "console";
  const openView = (view: "editor" | "console") =>
    navigate({ to: "/p/$projectId", params: { projectId }, search: { view } });

  const { data: singleProject } = useProject(projectId);
  const { data: projects } = useProjects();

  const currentProject = singleProject ?? projects?.find((p) => p.id === projectId);
  const projectName = currentProject?.name ?? projectId;

  return (
    <>
      {viewMode === "editor" ? (
        <ProjectWorkspace
          projectId={projectId}
          onOpenConsole={() => void openView("console")}
        />
      ) : (
        <ProjectConsoleView
          projectName={projectName}
          project={currentProject}
          onOpenSandbox={() => void openView("editor")}
        />
      )}
      <DeployPreflightHost />
    </>
  );
}
