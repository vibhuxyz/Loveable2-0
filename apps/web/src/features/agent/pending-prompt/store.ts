import { create } from "zustand";

export interface PendingAgentPrompt {
  projectId: string;
  prompt: string;
}

interface PendingPromptState {
  pending: PendingAgentPrompt | null;
  request: (pending: PendingAgentPrompt) => void;
  take: (projectId: string, expected: PendingAgentPrompt) => string | undefined;
}

export const usePendingPromptStore = create<PendingPromptState>((set, get) => ({
  pending: null,
  request: (pending) => set({ pending }),
  take: (projectId, expected) => {
    if (expected.projectId !== projectId || get().pending !== expected) return undefined;
    set({ pending: null });
    return expected.prompt;
  },
}));

export const pendingPromptStore = usePendingPromptStore;
