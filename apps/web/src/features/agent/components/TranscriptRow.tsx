import { memo } from "react";
import type { VerificationResult } from "@repo/contracts";
import type { Msg } from "../schemas/agentSchemas";
import {
  AgentBlock,
  QuestionCard,
  QuestionReplyBubble,
  RetryNotice,
  PlanDecisionBubble,
  ThemeChoiceCard,
  AgentTurn,
  type TranscriptItem,
} from "../transcript";
import type { MessageVersions } from "../message-versions";
import { UserMessageItem } from "./UserMessageItem";

type Responses = ReadonlyMap<string | undefined, Msg>;

function verificationOf(msg: Msg | null): VerificationResult[] | null {
  const verification = (msg?.data as { verification?: unknown } | null)?.verification;
  return Array.isArray(verification) ? (verification as VerificationResult[]) : null;
}

export interface TranscriptRowProps {
  item: TranscriptItem;
  responses: Responses;
  showMeta: boolean;
  projectId?: string;
  versions: MessageVersions | undefined;
  onViewAgent: (agent: string) => void;
}

function TranscriptRowView({ item, responses, showMeta, projectId, versions, onViewAgent }: TranscriptRowProps) {
  switch (item.kind) {
    case "user":
      return versions ? (
        <UserMessageItem
          msg={item.msg}
          editing={{ controls: (onEdit) => versions.controlsFor(item.msg, onEdit), onSubmit: (text) => versions.edit(item.msg, text) }}
        />
      ) : (
        <UserMessageItem msg={item.msg} />
      );
    case "reply":
      return <QuestionReplyBubble reply={item.reply} />;
    case "retry":
      return <RetryNotice msg={item.msg} />;
    case "plan-decision":
      return <PlanDecisionBubble feedback={item.feedback} isApproved={item.isApproved} />;
    case "theme-choice":
      return <ThemeChoiceCard theme={item.theme} />;
    case "question":
      return <AgentBlock text={null}><QuestionCard card={item.card} /></AgentBlock>;
    case "agent":
      return (
        <AgentTurn
          text={item.text}
          calls={item.calls}
          responses={responses}
          showMeta={showMeta}
          {...(projectId ? { projectId } : {})}
          verification={verificationOf(item.text)}
          isSuperseded={item.isSuperseded === true}
          {...(item.movedSummary ? { movedSummary: item.movedSummary } : {})}
          isSummaryMoved={item.isSummaryMoved === true}
          onViewAgent={onViewAgent}
        />
      );
    default: {
      const unhandled: never = item;
      return unhandled;
    }
  }
}

export const TranscriptRow = memo(TranscriptRowView);
