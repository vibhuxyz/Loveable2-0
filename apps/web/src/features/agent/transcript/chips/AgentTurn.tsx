import type { VerificationResult } from "@repo/contracts";
import type { Msg } from "../../schemas/agentSchemas";
import type { HandoffCard } from "../types";
import { ToolCallGroup } from "../../components/ToolCallGroup";
import { VerificationStatusBar } from "../../components/VerificationStatusBar";
import { AgentBlock } from "../AgentBlock";
import { activityChips } from "./activity";
import { ActivityChip } from "./ActivityChip";
import { DelegationChip } from "./DelegationChip";
import { presentAgentText } from "./present";
import { ReleaseActions } from "./ReleaseActions";
import { SummaryCard } from "./SummaryCard";
import { supersededText } from "./superseded-text";

type Responses = ReadonlyMap<string | undefined, Msg>;

export function AgentTurn({
  text,
  calls,
  responses,
  showMeta,
  projectId,
  verification = null,
  isSuperseded = false,
  movedSummary,
  isSummaryMoved = false,
  onViewAgent,
}: {
  text: Msg | null;
  calls: readonly Msg[];
  responses: Responses;
  showMeta: boolean;
  projectId?: string;
  verification?: VerificationResult[] | null;
  isSuperseded?: boolean;
  movedSummary?: HandoffCard;
  isSummaryMoved?: boolean;
  onViewAgent: (agent: string) => void;
}) {
  const presented = presentAgentText(text);
  const chips = activityChips(calls, responses);
  const agent = presented.delegation;
  const summary = movedSummary ?? (isSummaryMoved ? null : presented.handoff);
  return (
    <AgentBlock text={isSuperseded ? supersededText(presented.text) : presented.text} meta={showMeta && text && presented.text ? { createdAt: text.createdAt } : null}>
      {agent ? <DelegationChip agent={agent} onView={onViewAgent}>{calls.length > 0 ? <ToolCallGroup calls={calls} responsesByCallId={responses} /> : undefined}</DelegationChip> : null}
      {presented.statusLabel ? <ActivityChip kind="status" label={presented.statusLabel} /> : null}
      {presented.handoff?.createdPath ? <ActivityChip kind="file" label="Created" path={presented.handoff.createdPath} /> : null}
      {chips.map((chip) => (
        <ActivityChip key={chip.id} kind={chip.kind} label={chip.label} {...(chip.path ? { path: chip.path } : {})}>
          <ToolCallGroup calls={chip.calls} responsesByCallId={responses} />
        </ActivityChip>
      ))}
      {summary ? (
        <SummaryCard title={summary.title} bullets={summary.bullets} {...(summary.note ? { note: summary.note } : {})} />
      ) : null}
      {verification ? <VerificationStatusBar results={verification} /> : null}
      {text?.data?.merge?.merged ? <ReleaseActions {...(projectId ? { projectId } : {})} /> : null}
    </AgentBlock>
  );
}
