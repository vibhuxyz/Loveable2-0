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
    if (!pending || !options.projectId || !options.sessionId) return;
    const prompt = pendingPromptStore.getState().take(options.projectId, pending);
    if (!prompt) return;
    if (options.isBlocked) {
      fillRef.current(prompt);
      return;
    }
    sendRef.current(prompt);
  }, [pending, options.projectId, options.sessionId, options.isBlocked]);
}
