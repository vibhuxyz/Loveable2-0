import { create } from "zustand";

export interface PendingAgentPrompt {
  projectId: string;
  prompt: string;
}

interface PendingPromptState {
  pending: PendingAgentPrompt | null;
  request: (pending: PendingAgentPrompt) => void;
  clear: () => void;
}

export const usePendingPromptStore = create<PendingPromptState>((set) => ({
  pending: null,
  request: (pending) => set({ pending }),
  clear: () => set({ pending: null }),
}));

export const pendingPromptStore = usePendingPromptStore;
