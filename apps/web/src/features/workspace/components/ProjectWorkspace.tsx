import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/authStore";
import { setBalance, useBalance } from "@/features/billing/hooks/useCredits";
import { useBillingModalStore } from "@/features/billing/store/billingModalStore";
import { useProject } from "@/features/projects/hooks/useProject";
import { useSession } from "@/features/agent/hooks/useSession";
import { useConversationStream } from "@/features/agent/hooks/useConversationStream";
import { useNewChat } from "@/features/agent/hooks/useNewChat";
import { ChatPane } from "@/features/agent/components/ChatPane";
import { PreviewPane } from "@/features/preview/components/PreviewPane";
import { PlanTab } from "@/features/plan";
import { AssetsPane } from "@/features/assets";
import { LogsPane } from "@/features/logs";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { SplitPane } from "@/shared/components/ui/SplitPane";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { ProjectHeader } from "./ProjectHeader";
import { WorkspaceTabs } from "./WorkspaceTabs";
import { FilesPane } from "./FilesPane";
import { EditorPane } from "./EditorPane";
import { DiffPane } from "./DiffPane";
import { CodeSubscriptionPaywall } from "./CodeSubscriptionPaywall";
import { DatabasePane } from "./DatabasePane";
import { PlaceholderPane } from "./PlaceholderPane";
import { useTouchedFiles } from "../hooks/useTouchedFiles";
import { ProjectEnvironmentView } from "@/features/environment";
import "./editor.css";

export function ProjectWorkspace({
  projectId,
  onOpenConsole,
}: {
  projectId: string;
  onOpenConsole?: () => void;
}) {
  const [mobilePane, setMobilePane] = useState<"Chat" | "Workspace">("Chat");
  const { data: project } = useProject(projectId);
  const { data: session } = useSession(projectId);
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const activeTab = useWorkspaceStore((s) => s.activeTab);
  const openAddCredits = useBillingModalStore((s) => s.openAddCredits);
  const openUpgrade = useBillingModalStore((s) => s.openUpgrade);
  const newChat = useNewChat(projectId);

  useConversationStream(session?.id, session?.status, (usage) => {
    if (usage.creditsRemaining !== undefined) setBalance(queryClient, usage.creditsRemaining);
  });

  const touched = useTouchedFiles();
  const userCredits = useBalance();

  const rightPane = () => {
    switch (activeTab) {
      case "code":
        if (user?.plan === "FREE") {
          return <CodeSubscriptionPaywall onUpgrade={openUpgrade} />;
        }
        return (
          <div className="flex min-h-0 min-w-0 flex-1 gap-3">
            <FilesPane
              projectId={projectId}
              sessionId={session?.id}
              projectName={project?.name}
              touched={touched}
            />
            <EditorPane projectId={projectId} sessionId={session?.id} />
          </div>
        );
      case "preview":
        return <PreviewPane project={project} session={session} />;
      case "plan":
        return <PlanTab sessionId={session?.id} />;
      case "diff":
        return <DiffPane sessionId={session?.id ?? ""} />;
      case "assets":
        return <AssetsPane projectId={projectId} />;
      case "database":
        return <DatabasePane projectId={projectId} projectName={project?.name} templateId={project?.templateId} />;
      case "logs":
        return <LogsPane sessionId={session?.id} />;
      case "analytics":
        return (
          <PlaceholderPane
            title="Analytics"
            version="V6"
            description="Run counts, token spend and verify pass-rates arrive with observability."
          />
        );
      case "settings":
        return (
          <PlaceholderPane
            title="Settings"
            version="V2"
            description="Project name, template, environment variables and approval rules."
          />
        );
      case "connectors":
        return (
          <div data-console-tools className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border bg-surface p-4">
            <ProjectEnvironmentView projectId={projectId} projectName={project?.name ?? projectId} section="connectors" onIntegrate={() => setMobilePane("Chat")} />
          </div>
        );
      case "secrets":
        return (
          <div data-console-tools className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border bg-surface p-4">
            <ProjectEnvironmentView projectId={projectId} projectName={project?.name ?? projectId} section="secrets" />
          </div>
        );
    }
  };

  return (
    <div data-editor className="flex min-h-0 flex-1 flex-col">
      <ProjectHeader
        projectId={projectId}
        project={project}
        session={session}
        onAddCredits={openAddCredits}
        onUpgrade={openUpgrade}
        onOpenConsole={onOpenConsole}
        isNewChatBusy={newChat.isBusy}
        onNewChat={newChat.start}
      />

      <div data-editor-body data-pane={mobilePane} className="flex min-h-0 flex-1 flex-col gap-2 p-2 lg:p-4">
        <div role="group" aria-label="Editor panels" className="grid grid-cols-2 rounded-xl bg-surface-2 p-1 lg:hidden">
          {(["Chat", "Workspace"] as const).map((pane) => (
            <button key={pane} type="button" aria-pressed={mobilePane === pane} onClick={() => setMobilePane(pane)}
              className="rounded-lg py-2 text-sm font-semibold text-muted aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-xs">
              {pane}
            </button>
          ))}
        </div>
        <SplitPane
          storageKey="workspace"
          defaultRatio={0.3}
          minRatio={0.2}
          maxRatio={0.6}
          left={
            <ErrorBoundary>
              <ChatPane
                key={session?.id ?? "no-session"}
                projectId={projectId}
                session={session}
                userCredits={userCredits}
                onAddCredits={openAddCredits}
              />
            </ErrorBoundary>
          }
          right={
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <WorkspaceTabs />
              {rightPane()}
            </div>
          }
        />
      </div>
    </div>
  );
}
