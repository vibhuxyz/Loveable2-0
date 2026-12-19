import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { Approval, Msg } from "../schemas/agentSchemas";
import { agentApi } from "../api/agentApi";
import { useStickToBottom } from "../hooks/useStickToBottom";
import { RunningStatusRow, buildTranscriptItems, visibleTranscriptItems } from "../transcript";
import { ApprovalCard } from "./ApprovalCard";
import { useMessageVersions } from "../message-versions";
import { useAgentStore } from "../store/agentStore";
import { StreamingBlock } from "./StreamingBlock";
import { TranscriptRow } from "./TranscriptRow";

const NO_APPROVALS: Approval[] = [];

function EmptyState() {
  return (
    <div className="m-auto max-w-70 text-center">
      <Sparkles className="mx-auto size-7 text-muted" />
      <p className="mt-3 text-[13px] text-foreground-secondary">
        Describe the app you want. The agent plans it, writes the files, and the preview
        updates itself.
      </p>
    </div>
  );
}

export function MessageList({
  messages,
  running,
  statusDetail,
  sessionId,
  projectId,
  onStop,
  footer,
}: {
  messages: Msg[];
  running: boolean;
  statusDetail: string;
  sessionId?: string;
  projectId?: string;
  onStop: () => void;
  footer?: ReactNode;
}) {
  const hasDelta = useAgentStore((state) => state.delta !== "");
  const listRef = useRef<HTMLDivElement>(null);
  useStickToBottom(listRef);

  const { data: approvals = NO_APPROVALS } = useQuery({
    queryKey: ["approvals", sessionId],
    queryFn: () => (sessionId ? agentApi.listApprovals(sessionId) : Promise.resolve([])),
    enabled: Boolean(sessionId),
    refetchInterval: (query) => {
      const hasPending = query.state.data?.some((a) => a.status === "PENDING");
      return hasPending ? 1000 : false;
    },
  });

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
    const panel = list.parentElement;
    if (panel) panel.scrollTop = 0;
  }, [messages, running, approvals]);

  const versions = useMessageVersions({ messages, sessionId, isBusy: running || Boolean(footer) });
  const visibleMessages = versions.view.messages;
  const responses = useMemo(
    () => new Map(visibleMessages.filter((m) => m.type === "toolResponse").map((m) => [m.data?.toolCallId, m])),
    [visibleMessages],
  );
  const [agentFilter, setAgentFilter] = useState<string | null>(null);
  const items = useMemo(
    () => visibleTranscriptItems(buildTranscriptItems(visibleMessages), agentFilter),
    [visibleMessages, agentFilter],
  );
  const lastIndex = items.length - 1;

  return (
    <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 *:shrink-0">
      {items.length === 0 && !hasDelta && !running && !footer && <EmptyState />}
      {agentFilter ? (
        <button type="button" onClick={() => setAgentFilter(null)} className="self-start text-[12px] text-foreground-secondary hover:text-foreground">
          Showing {agentFilter} messages. Show the full transcript.
        </button>
      ) : null}

      {items.map((item, index) => (
        <TranscriptRow
          key={item.id}
          item={item}
          responses={responses}
          showMeta={item.kind === "agent" && item.isTurnEnd && !(running && index === lastIndex)}
          {...(projectId ? { projectId } : {})}
          versions={item.kind === "user" ? versions : undefined}
          onViewAgent={setAgentFilter}
        />
      ))}

      <StreamingBlock />

      {running && <RunningStatusRow statusDetail={statusDetail} onStop={onStop} onViewAgent={setAgentFilter} />}

      {footer}
      {sessionId &&
        approvals
          .filter((a) => a.status === "PENDING")
          .map((a) => (
            <ApprovalCard key={a.id} approval={a} sessionId={sessionId} />
          ))}
    </div>
  );
}
