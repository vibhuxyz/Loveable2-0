import { describe, expect, it } from "bun:test";
import type { VerificationResult } from "@repo/contracts";
import type { ExecutableTask } from "../src/executor";
import { createBuildBatcher } from "../src/executor/verifier/build-batcher";
import { createSerialQueue } from "../src/executor/verifier/serial-queue";
import type { LintTarget, WorkspaceChecks } from "../src/executor/verifier/types";
import { createWorkspaceVerifier } from "../src/executor/verifier/workspace-verifier";

const TASK: ExecutableTask = { id: "task-1", status: "running", dependsOn: [], owns: ["src/a/**"], title: "Task", attemptsMade: 0 };
const SIGNAL = new AbortController().signal;

function passed(check: VerificationResult["check"]): VerificationResult {
  return { ok: true, check, errors: [] };
}

function failed(check: VerificationResult["check"], message: string): VerificationResult {
  return { ok: false, check, errors: [{ message }] };
}

function deferred() {
  let release: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

function fakeChecks(overrides: Partial<WorkspaceChecks> = {}): WorkspaceChecks & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    install: async () => {
      calls.push("install");
      return passed("install");
    },
    typecheck: async () => {
      calls.push("tsc");
      return passed("tsc");
    },
    lint: async (_cwd, paths) => {
      calls.push(`lint:${paths?.join(",") ?? "project"}`);
      return passed("lint");
    },
    build: async () => {
      calls.push("build");
      return passed("build");
    },
    lintTarget: async (): Promise<LintTarget> => ({ kind: "paths", paths: ["src/a/page.tsx"] }),
    ...overrides,
  };
}

async function flush(): Promise<void> {
  for (let turn = 0; turn < 20; turn++) await Promise.resolve();
}

describe("createWorkspaceVerifier", () => {
  it("runs install, tsc, lint on the owned files, then build", async () => {
    const checks = fakeChecks();
    const results = await createWorkspaceVerifier("/work", checks)(TASK, SIGNAL);
    expect(checks.calls).toEqual(["install", "tsc", "lint:src/a/page.tsx", "build"]);
    expect(results.map((result) => result.check)).toEqual(["tsc", "lint", "build"]);
  });

  it("never runs two type checks of one workspace at the same time", async () => {
    const gate = deferred();
    const events: string[] = [];
    const checks = fakeChecks({
      typecheck: async () => {
        events.push("tsc-start");
        if (events.length === 1) await gate.promise;
        events.push("tsc-end");
        return passed("tsc");
      },
    });
    const verify = createWorkspaceVerifier("/work", checks);
    const first = verify(TASK, SIGNAL);
    const second = verify(TASK, SIGNAL);
    await flush();
    expect(events).toEqual(["tsc-start"]);
    gate.release();
    await Promise.all([first, second]);
    expect(events).toEqual(["tsc-start", "tsc-end", "tsc-start", "tsc-end"]);
  });

  it("lints outside the workspace lock, so another task can type check meanwhile", async () => {
    const lintGate = deferred();
    const events: string[] = [];
    const checks = fakeChecks({
      typecheck: async () => {
        events.push("tsc");
        return passed("tsc");
      },
      lint: async () => {
        events.push("lint-start");
        if (!events.includes("lint-released")) await lintGate.promise;
        return passed("lint");
      },
    });
    const verify = createWorkspaceVerifier("/work", checks);
    const first = verify(TASK, SIGNAL);
    await flush();
    const second = verify(TASK, SIGNAL);
    await flush();
    expect(events.slice(0, 3)).toEqual(["tsc", "lint-start", "tsc"]);
    events.push("lint-released");
    lintGate.release();
    await Promise.all([first, second]);
  });

  it("stops after a failed type check, without lint or build", async () => {
    const checks = fakeChecks({ typecheck: async () => failed("tsc", "bad type") });
    const results = await createWorkspaceVerifier("/work", checks)(TASK, SIGNAL);
    expect(results).toEqual([failed("tsc", "bad type")]);
    expect(checks.calls).toEqual(["install"]);
  });

  it("stops after a failed lint, without a build", async () => {
    const checks = fakeChecks({ lint: async () => failed("lint", "set state in effect") });
    const results = await createWorkspaceVerifier("/work", checks)(TASK, SIGNAL);
    expect(results.map((result) => result.ok)).toEqual([true, false]);
    expect(checks.calls).toEqual(["install", "tsc"]);
  });

  it("returns only the install failure when install fails", async () => {
    const checks = fakeChecks({ install: async () => failed("install", "bun install failed") });
    expect(await createWorkspaceVerifier("/work", checks)(TASK, SIGNAL)).toEqual([failed("install", "bun install failed")]);
  });

  it("skips lint when the task owns no lintable file, and lints the project when told to", async () => {
    const none = fakeChecks({ lintTarget: async () => ({ kind: "none" }) });
    await createWorkspaceVerifier("/work", none)(TASK, SIGNAL);
    expect(none.calls).toEqual(["install", "tsc", "build"]);
    const project = fakeChecks({ lintTarget: async () => ({ kind: "project" }) });
    await createWorkspaceVerifier("/work", project)(TASK, SIGNAL);
    expect(project.calls).toContain("lint:project");
  });
});

describe("createBuildBatcher", () => {
  it("lets every request made before a build starts share that build", async () => {
    const gate = deferred();
    const state = { builds: 0 };
    const batcher = createBuildBatcher(createSerialQueue(), async () => {
      state.builds += 1;
      if (state.builds === 1) await gate.promise;
      return passed("build");
    });
    const running = batcher.request();
    await flush();
    const second = batcher.request();
    const third = batcher.request();
    expect(second).toBe(third);
    gate.release();
    await Promise.all([running, second, third]);
    expect(state.builds).toBe(2);
  });

  it("starts a new build for a request made after the shared one began", async () => {
    const state = { builds: 0 };
    const batcher = createBuildBatcher(createSerialQueue(), async () => {
      state.builds += 1;
      return passed("build");
    });
    await batcher.request();
    await batcher.request();
    expect(state.builds).toBe(2);
  });

  it("keeps building after one build throws", async () => {
    const state = { builds: 0 };
    const batcher = createBuildBatcher(createSerialQueue(), async () => {
      state.builds += 1;
      if (state.builds === 1) throw new Error("next build crashed");
      return passed("build");
    });
    await expect(batcher.request()).rejects.toThrow("next build crashed");
    expect(await batcher.request()).toEqual(passed("build"));
  });
});
