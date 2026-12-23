import type { ConsoleTab } from "../navigation";
import type { Project } from "@/features/projects/schemas/projectSchemas";
import { AppConnections } from "../connections";
import { SettingsPanel } from "../settings";
import { ProjectConsoleSidebar } from "./ProjectConsoleSidebar";
import { ProjectConsoleHeader } from "./ProjectConsoleHeader";
import { ProjectConsoleProjectHeader } from "./ProjectConsoleProjectHeader";
import { ProjectConsoleLivePreview } from "./ProjectConsoleLivePreview";
import { useBillingModalStore } from "@/features/billing/store/billingModalStore";
import { UpgradeModal } from "@/features/billing/components/UpgradeModal";
import { AddCreditsModal } from "@/features/billing/components/AddCreditsModal";
import { useBalance } from "@/features/billing/hooks/useCredits";
import {
  useConnectVercel,
  useDeploy,
  useVercelStatus,
} from "@/features/deployments/hooks/useDeployment";
import { ProjectDatabaseView } from "@/features/database";
import { ProjectEnvironmentView } from "@/features/environment";
import "./console.css";

function usePublishing(projectId: string) {
  const hosting = useVercelStatus();
  const connectVercel = useConnectVercel();
  const deploy = useDeploy(projectId);

  const handleDeploy = () => {
    if (!hosting.data?.connected) {
      connectVercel.mutate(projectId);
    } else {
      deploy.mutate({});
    }
  };

  const error = hosting.error ?? connectVercel.error ?? deploy.error;
  return {
    onPublish: handleDeploy,
    isPending: hosting.isLoading || connectVercel.isPending || deploy.isPending,
    publishLabel: hosting.data?.connected ? "Publish" : "Set up publishing",
    notice: error?.message ?? (deploy.isSuccess ? "Publishing started." : undefined),
  };
}

export function ProjectConsoleView({
  activeTab,
  onSelectTab,
  projectName,
  project,
  onOpenSandbox,
}: {
  activeTab: ConsoleTab;
  onSelectTab: (tab: ConsoleTab) => void;
  projectName: string;
  project: Project;
  onOpenSandbox: () => void;
}) {
  const credits = useBalance();

  const {
    isAddCreditsOpen,
    isUpgradeOpen,
    openAddCredits,
    closeAddCredits,
    openUpgrade,
    closeUpgrade,
  } = useBillingModalStore();

  const publishing = usePublishing(project.id);
  const isSettings = activeTab === "settings";
  const projectHeader = (
    <ProjectConsoleProjectHeader
      heading={isSettings ? "h2" : "h1"}
      projectName={projectName}
      project={project}
      onOpenSandbox={onOpenSandbox}
      onOpenDeploy={publishing.onPublish}
    />
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden">
      <div data-console-theme className="hidden shrink-0 lg:flex">
        <ProjectConsoleSidebar
          projectName={projectName}
          activeTab={activeTab}
          projectId={project.id}
          onOpenUpgrade={openUpgrade}
          onOpenAddCredits={openAddCredits}
        />
      </div>
      <div data-console-theme className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <ProjectConsoleHeader activeTab={activeTab} onSelect={onSelectTab} onOpenAddCredits={openAddCredits} />
        <div className="flex-1 overflow-y-auto bg-slate-50">
          {activeTab === "console" && (
            <ProjectConsoleLivePreview
              project={project}
              onEdit={onOpenSandbox}
              {...publishing}
            />
          )}
          {isSettings && (
            <SettingsPanel project={project} onSelect={onSelectTab}>
              {projectHeader}
            </SettingsPanel>
          )}
          {activeTab === "connectors" && (
            <AppConnections projectId={project.id} projectName={projectName} onIntegrate={onOpenSandbox} />
          )}
          {!isSettings && activeTab !== "console" && activeTab !== "connectors" && projectHeader}

          {activeTab === "databases" && (
            <div data-console-tools className="p-4 sm:p-6">
              <ProjectDatabaseView
                projectId={project.id}
                projectName={projectName}
                templateId={project.templateId}
              />
            </div>
          )}

          {(activeTab === "environment" || activeTab === "secrets") && (
            <div data-console-tools className="p-4 sm:p-6">
              <ProjectEnvironmentView projectId={project.id} projectName={projectName}
                section={activeTab} />
            </div>
          )}
        </div>
      </div>

      <UpgradeModal
        isOpen={isUpgradeOpen}
        onClose={closeUpgrade}
        onOpenAddCredits={openAddCredits}
      />

      <AddCreditsModal
        isOpen={isAddCreditsOpen}
        currentCredits={credits}
        onClose={closeAddCredits}
        onOpenUpgrade={openUpgrade}
      />
    </div>
  );
}
