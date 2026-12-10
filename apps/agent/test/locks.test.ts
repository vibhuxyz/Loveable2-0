import { describe, expect, it } from "bun:test";
import { LockOrderError, LockTimeoutError, withMerge, withMergeThenWorkspace, withWorkspace } from "../src/worker/locks";

describe("ordered locks", () => {
  it("refuses to take the merge lock while holding a workspace lock", async () => {
    await expect(withWorkspace("/w", () => withMerge("/repo", async () => "never"))).rejects.toBeInstanceOf(LockOrderError);
  });

  it("allows merge then workspace, and re-entering a lock already held", async () => {
    const result = await withMergeThenWorkspace({ repoDir: "/repo", worktreeDir: "/w" }, () => withWorkspace("/w", () => withMerge("/repo", async () => "ok")));
    expect(result).toBe("ok");
  });

  it("serializes work on the same workspace", async () => {
    const order: string[] = [];
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const first = withWorkspace("/serial", async () => {
      order.push("first-start");
      await gate;
      order.push("first-end");
    });
    const second = withWorkspace("/serial", async () => void order.push("second"));
    await Bun.sleep(5);
    release();
    await Promise.all([first, second]);
    expect(order).toEqual(["first-start", "first-end", "second"]);
  });

  it("times out instead of waiting forever, and does not run the timed-out work", async () => {
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const holder = withWorkspace("/slow", () => gate);
    let didRun = false;
    await expect(withWorkspace("/slow", async () => void (didRun = true), 20)).rejects.toBeInstanceOf(LockTimeoutError);
    release();
    await holder;
    await withWorkspace("/slow", async () => {});
    expect(didRun).toBe(false);
  });
});
