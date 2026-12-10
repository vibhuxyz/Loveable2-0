import { create } from "zustand";

interface PreviewNavState {
  sessionId: string | null;
  route: string | null;
  revision: number;
  showRoute: (sessionId: string, route: string) => void;
}

export const usePreviewNavStore = create<PreviewNavState>((set) => ({
  sessionId: null,
  route: null,
  revision: 0,
  showRoute: (sessionId, route) => set((state) => ({ sessionId, route, revision: state.revision + 1 })),
}));
