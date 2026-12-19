import { useMemo } from "react";
import { versionRootOf } from "@repo/contracts";
import { useSendMessage, type OutgoingMessage } from "../hooks/useSendMessage";
import type { Msg } from "../schemas/agentSchemas";
import { applyVersionView, latestEditableMessage, type VersionView } from "./apply-version-view";
import { useVersionSelection } from "./use-version-selection";
import type { UserMessageControls } from "./UserMessageActions";

function payloadFor(msg: Msg, prompt: string): OutgoingMessage {
  const attachments = msg.data?.attachments ?? [];
  const selection = msg.data?.selection;
  return {
    prompt,
    versionOf: versionRootOf(msg),
    ...(attachments.length > 0 ? { attachments } : {}),
    ...(selection ? { selection } : {}),
  };
}

export interface MessageVersions {
  readonly view: VersionView;
  controlsFor: (msg: Msg, onEdit: () => void) => UserMessageControls;
  edit: (msg: Msg, prompt: string) => void;
}

export function useMessageVersions(options: {
  messages: readonly Msg[];
  sessionId: string | undefined;
  isBusy: boolean;
}): MessageVersions {
  const { messages, sessionId, isBusy } = options;
  const send = useSendMessage(sessionId);
  const { selectedByRoot, select } = useVersionSelection(messages);
  const view = useMemo(() => applyVersionView(messages, selectedByRoot), [messages, selectedByRoot]);
  const editableSeq = latestEditableMessage(view.messages)?.seq;
  const canModify = !isBusy && !send.isPending;

  return {
    view,
    edit: (msg, prompt) => send.mutate(payloadFor(msg, prompt)),
    controlsFor: (msg, onEdit) => {
      const version = view.infoBySeq.get(msg.seq) ?? null;
      const isEditable = canModify && msg.seq === editableSeq;
      return {
        version,
        canModify: isEditable,
        errorMessage: isEditable && send.error ? send.error.message : null,
        onSelectVersion: (seq) => select(versionRootOf(msg), seq),
        onResend: () => send.mutate(payloadFor(msg, msg.content)),
        onEdit,
      };
    },
  };
}
