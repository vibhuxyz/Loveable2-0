import { useEffect, useRef } from "react";
import { pendingPromptStore } from "./store";

export function usePendingAgentPrompt(options: {
  projectId: string | undefined;
  sessionId: string | undefined;
  isBlocked: boolean;
  send: (prompt: string) => void;
  fillDraft: (prompt: string) => void;
}) {
  const pending = pendingPromptStore((state) => state.pending);
  const sendRef = useRef(options.send);
  const fillRef = useRef(options.fillDraft);

  useEffect(() => {
    sendRef.current = options.send;
    fillRef.current = options.fillDraft;
  }, [options.send, options.fillDraft]);

  useEffect(() => {
    if (!pending || pending.projectId !== options.projectId || !options.sessionId) return;
    if (pendingPromptStore.getState().pending !== pending) return;
    pendingPromptStore.getState().clear();
    if (options.isBlocked) {
      fillRef.current(pending.prompt);
      return;
    }
    sendRef.current(pending.prompt);
  }, [pending, options.projectId, options.sessionId, options.isBlocked]);
}
