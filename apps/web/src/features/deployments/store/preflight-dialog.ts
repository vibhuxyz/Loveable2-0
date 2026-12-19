import { create } from "zustand";

interface PreflightDialogState {
  readonly projectId: string | null;
  open: (projectId: string) => void;
  close: () => void;
}

export const usePreflightDialogStore = create<PreflightDialogState>((set) => ({
  projectId: null,
  open: (projectId) => set({ projectId }),
  close: () => set({ projectId: null }),
}));
