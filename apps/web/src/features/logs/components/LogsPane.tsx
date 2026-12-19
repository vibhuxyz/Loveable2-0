import { useState } from "react";
import { Terminal, Trash2 } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Panel, PanelHeader } from "@/shared/components/ui/Panel";
import { cn } from "@/shared/lib/cn";
import { useDevLogs } from "../hooks/use-dev-logs";
import { useTelemetryStore } from "../store/telemetry-store";
import { ConsoleView } from "./ConsoleView";
import { NetworkView } from "./NetworkView";
import { TerminalView } from "./TerminalView";

const VIEWS = ["terminal", "console", "network"] as const;
type LogsView = (typeof VIEWS)[number];

const VIEW_LABEL: Record<LogsView, string> = {
  terminal: "Terminal",
  console: "Console",
  network: "Network",
};

function LogsBody({ sessionId }: { sessionId: string }) {
  const [view, setView] = useState<LogsView>("terminal");
  const dev = useDevLogs(sessionId);
  const { consoleEntries, networkEntries, clearTelemetry } = useTelemetryStore(
    useShallow((s) => ({ consoleEntries: s.consoleEntries, networkEntries: s.networkEntries, clearTelemetry: s.clear })),
  );
  const counts: Record<LogsView, number> = {
    terminal: dev.lines.length,
    console: consoleEntries.length,
    network: networkEntries.length,
  };
  const clear = () => {
    dev.clear();
    clearTelemetry();
  };

  return (
    <>
      <PanelHeader
        icon={<Terminal className="size-[18px] text-foreground-secondary" aria-hidden />}
        title="Logs"
        actions={
          <button
            type="button"
            onClick={clear}
            aria-label="Clear logs"
            title="Clear logs"
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Trash2 className="size-4" />
          </button>
        }
      />
      <div role="tablist" className="flex gap-1 border-b border-border-soft px-3 py-2">
        {VIEWS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => setView(id)}
            className={cn(
              "cursor-pointer rounded-lg px-3 py-1 text-[13px] transition-colors",
              view === id ? "bg-surface-3 text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            {VIEW_LABEL[id]}
            <span className="ml-1.5 text-xs text-muted">{counts[id]}</span>
          </button>
        ))}
      </div>
      {view === "terminal" && <TerminalView lines={dev.lines} isRunning={dev.isRunning} error={dev.error} />}
      {view === "console" && <ConsoleView entries={consoleEntries} />}
      {view === "network" && <NetworkView entries={networkEntries} />}
    </>
  );
}

export function LogsPane({ sessionId }: { sessionId: string | undefined }) {
  return (
    <Panel className="flex-1">
      {sessionId ? (
        <LogsBody key={sessionId} sessionId={sessionId} />
      ) : (
        <>
          <PanelHeader icon={<Terminal className="size-[18px] text-foreground-secondary" aria-hidden />} title="Logs" />
          <p className="p-6 text-[13px] text-muted">Open a chat to see the running app's logs.</p>
        </>
      )}
    </Panel>
  );
}
