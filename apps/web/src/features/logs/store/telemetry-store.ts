import { create } from "zustand";
import type { ConsoleEntry, NetworkEntry, TelemetryEvent } from "../lib/telemetry-protocol";

export const MAX_TELEMETRY_ENTRIES = 500;

interface TelemetryState {
  sessionId: string | null;
  consoleEntries: readonly ConsoleEntry[];
  networkEntries: readonly NetworkEntry[];
  push: (sessionId: string, events: readonly TelemetryEvent[]) => void;
  clear: () => void;
}

function capped<T>(items: readonly T[]): readonly T[] {
  return items.length > MAX_TELEMETRY_ENTRIES ? items.slice(items.length - MAX_TELEMETRY_ENTRIES) : items;
}

export const useTelemetryStore = create<TelemetryState>((set) => ({
  sessionId: null,
  consoleEntries: [],
  networkEntries: [],
  push: (sessionId, events) =>
    set((state) => {
      const base = state.sessionId === sessionId ? state : { consoleEntries: [], networkEntries: [] };
      const consoleAdded = events.flatMap((event) => (event.kind === "console" ? [event.entry] : []));
      const networkAdded = events.flatMap((event) => (event.kind === "network" ? [event.entry] : []));
      return {
        sessionId,
        consoleEntries: capped([...base.consoleEntries, ...consoleAdded]),
        networkEntries: capped([...base.networkEntries, ...networkAdded]),
      };
    }),
  clear: () => set({ consoleEntries: [], networkEntries: [] }),
}));
