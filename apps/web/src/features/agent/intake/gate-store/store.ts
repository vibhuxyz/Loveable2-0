import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { IntakeGate } from "../types";
import { MAX_STORED_SESSIONS, STORAGE_KEY, STORAGE_VERSION } from "./constants";
import { restoreIntake, withEntry, type StoredIntake } from "./records";
import { safeSessionStorage } from "./safe-session-storage";

export type GateUpdate = IntakeGate | null | ((current: IntakeGate | null) => IntakeGate | null);

interface IntakeGateState extends StoredIntake {
  setGate: (sessionId: string, update: GateUpdate) => void;
  setActivePrompt: (sessionId: string, prompt: string | null) => void;
}

export const useIntakeGateStore = create<IntakeGateState>()(
  persist(
    (set) => ({
      gates: {},
      activePrompts: {},
      setGate: (sessionId, update) =>
        set((state) => {
          const current = state.gates[sessionId] ?? null;
          const next = typeof update === "function" ? update(current) : update;
          if (next === current) return state;
          return { gates: withEntry(state.gates, sessionId, next, MAX_STORED_SESSIONS) };
        }),
      setActivePrompt: (sessionId, prompt) =>
        set((state) => ({ activePrompts: withEntry(state.activePrompts, sessionId, prompt, MAX_STORED_SESSIONS) })),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => safeSessionStorage),
      partialize: (state): StoredIntake => ({ gates: state.gates, activePrompts: state.activePrompts }),
      merge: (persisted, current) => ({ ...current, ...restoreIntake(persisted) }),
    },
  ),
);

export const intakeGateStore = useIntakeGateStore;
