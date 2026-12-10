import { beforeAll, beforeEach, describe, expect, it } from "bun:test";
import type { IntakeGate } from "@/features/agent/intake/types";
import { INTERRUPTED_ERROR, MAX_STORED_SESSIONS, STORAGE_KEY } from "@/features/agent/intake/gate-store/constants";
import { interruptWorking, restoreIntake, withEntry } from "@/features/agent/intake/gate-store/records";

class MemoryStorage {
  private readonly items = new Map<string, string>();
  getItem(name: string): string | null {
    return this.items.get(name) ?? null;
  }
  setItem(name: string, value: string): void {
    this.items.set(name, value);
  }
  removeItem(name: string): void {
    this.items.delete(name);
  }
}

const storage = new MemoryStorage();

function gate(overrides: Partial<IntakeGate> = {}): IntakeGate {
  return { prompt: "build a todo app", status: "asking", questions: [], asked: [], answers: {}, error: null, afterSeq: -1, ...overrides };
}

type StoreModule = typeof import("@/features/agent/intake/gate-store/store");
const loaded: { store?: StoreModule["intakeGateStore"] } = {};

beforeAll(async () => {
  Object.assign(globalThis, { sessionStorage: storage });
  loaded.store = (await import("@/features/agent/intake/gate-store/store")).intakeGateStore;
});

beforeEach(() => {
  loaded.store?.setState({ gates: {}, activePrompts: {} });
});

describe("withEntry", () => {
  it("moves an updated key to the end, drops a cleared key, and keeps only the newest entries", () => {
    const records = { a: 1, b: 2 };
    expect(Object.keys(withEntry(records, "a", 3, 5))).toEqual(["b", "a"]);
    expect(withEntry(records, "a", null, 5)).toEqual({ b: 2 });
    expect(Object.keys(withEntry(records, "c", 3, 2))).toEqual(["b", "c"]);
  });
});

describe("restoreIntake", () => {
  it("marks a step that was waiting on the server as interrupted, so it can be retried", () => {
    expect(interruptWorking(gate({ status: "planning" })).error).toBe(INTERRUPTED_ERROR);
    expect(interruptWorking(gate({ status: "reviewing-plan" })).error).toBeNull();
  });

  it("drops stored entries that do not look like an intake gate", () => {
    const restored = restoreIntake({
      gates: { good: gate(), bad: { prompt: 4 }, odd: gate({ status: "unknown" as IntakeGate["status"] }) },
      activePrompts: { good: "build a todo app", bad: 7 },
    });
    expect(Object.keys(restored.gates)).toEqual(["good"]);
    expect(restored.activePrompts).toEqual({ good: "build a todo app" });
    expect(restoreIntake("garbage")).toEqual({ gates: {}, activePrompts: {} });
  });
});

describe("intake gate store", () => {
  it("keeps each session's intake separately and survives the chat unmounting", () => {
    const store = loaded.store;
    store?.getState().setGate("session-a", gate({ prompt: "todo app" }));
    store?.getState().setGate("session-b", gate({ prompt: "shop" }));
    store?.getState().setGate("session-a", (current) => (current ? { ...current, status: "reviewing-plan" } : current));
    expect(store?.getState().gates["session-a"]?.status).toBe("reviewing-plan");
    expect(store?.getState().gates["session-b"]?.prompt).toBe("shop");
  });

  it("writes the intake to sessionStorage so a reload can restore it", () => {
    loaded.store?.getState().setGate("session-a", gate({ status: "planning" }));
    loaded.store?.getState().setActivePrompt("session-a", "build a todo app");
    const saved = JSON.parse(storage.getItem(STORAGE_KEY) ?? "{}") as { state: unknown };
    const restored = restoreIntake(saved.state);
    expect(restored.gates["session-a"]?.error).toBe(INTERRUPTED_ERROR);
    expect(restored.activePrompts["session-a"]).toBe("build a todo app");
  });

  it("keeps at most the newest sessions", () => {
    for (let index = 0; index <= MAX_STORED_SESSIONS; index++) loaded.store?.getState().setGate(`session-${index}`, gate());
    const gates = loaded.store?.getState().gates ?? {};
    expect(Object.keys(gates)).toHaveLength(MAX_STORED_SESSIONS);
    expect(gates["session-0"]).toBeUndefined();
  });

  it("removes a session's intake when it is cleared", () => {
    loaded.store?.getState().setGate("session-a", gate());
    loaded.store?.getState().setGate("session-a", null);
    expect(loaded.store?.getState().gates).toEqual({});
  });
});
