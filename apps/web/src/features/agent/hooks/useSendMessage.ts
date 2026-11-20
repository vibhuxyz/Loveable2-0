import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { agentApi, type SendMessagePayload } from "../api/agentApi";
import { apiErrorCode } from "@/shared/lib/api-error";
import { agentStore } from "../store/agentStore";

export type OutgoingMessage = SendMessagePayload;

export function useSendMessage(sessionId: string | undefined) {
  return useMutation({
    mutationFn: (message: OutgoingMessage) => {
      if (!sessionId) throw new Error("No active session");
      agentStore.getState().setStopNotice(null);
      agentStore.getState().setRunning(true, "Sending your request…");
      return agentApi.sendMessage(sessionId, message);
    },
    onError: (err: Error) => {
      agentStore.getState().setRunning(false);
      const code = apiErrorCode(err);
      if (code === "OUT_OF_CREDITS") {
        agentStore.getState().setStopNotice({ reason: "outOfCredits", detail: err.message });
      }
      if (code === "PROVIDER_UNAVAILABLE") {
        agentStore.getState().setStopNotice({ reason: "providerOutOfCredit", detail: err.message });
      }
    },
  });
}

export function useStopConversation(sessionId: string | undefined) {
  return useMutation({
    mutationFn: () => {
      if (!sessionId) throw new Error("No active session");
      agentStore.getState().setRunning(true, "Stopping AI…");
      return agentApi.stopConversation(sessionId);
    },
    onSuccess: () => {
      agentStore.getState()
        .setStopNotice({ reason: "cancelled", detail: "Run stopped by user" });
    },
    onSettled: () => {
      agentStore.getState().setRunning(false);
    },
  });
}

export function useEnhancePrompt() {
  const controllerRef = useRef<AbortController | null>(null);
  const mutation = useMutation({
    mutationFn: (prompt: string) => {
      const controller = new AbortController();
      controllerRef.current = controller;
      return agentApi.enhancePrompt(prompt, controller.signal);
    },
  });

  useEffect(() => () => controllerRef.current?.abort(), []);

  const cancel = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    mutation.reset();
  };

  return { ...mutation, cancel };
}
