import { describe, expect, it } from "bun:test";
import type { TaskStatus } from "@repo/contracts";
import { summarizeFeatureProgress, type ProgressTask } from "../src";

function task(type: ProgressTask["type"], featureId: string, status: TaskStatus, extra: Partial<ProgressTask> = {}): ProgressTask {
  return { type, featureId, status, title: `${type} task`, owns: [], ...extra };
}

describe("summarizeFeatureProgress", () => {
  it("shows a finished feature, one being built and one queued, in build order", () => {
    const progress = summarizeFeatureProgress([
      task("page", "entity-todo", "running", { owns: ["src/app/page.tsx", "src/app/loading.tsx"] }),
      task("api", "entity-todo", "done"),
      task("feature-check", "entity-todo", "pending", { title: "Check feature: Todo management" }),
      task("auth", "auth", "done"),
      task("page", "auth", "done", { owns: ["src/app/login/page.tsx"] }),
      task("feature-check", "auth", "done", { title: "Check feature: Authentication" }),
      task("page", "account", "pending"),
      task("scaffold", "foundation", "done"),
    ]);
    expect(progress.map((feature) => feature.id)).toEqual(["foundation", "auth", "entity-todo", "account"]);
    expect(progress[1]).toMatchObject({ label: "Authentication", status: "completed", route: "/login" });
    expect(progress[2]).toMatchObject({ label: "Todo management", status: "in-progress", backend: "ready", frontend: "building", check: "queued", route: "/" });
    expect(progress[3]).toMatchObject({ label: "Account settings", status: "queued", backend: "none" });
  });

  it("reports a failed feature and ignores tasks planned without features", () => {
    const progress = summarizeFeatureProgress([task("api", "entity-todo", "failed"), { type: "page", status: "done", title: "Old page", owns: [] }]);
    expect(progress).toHaveLength(1);
    expect(progress[0]).toMatchObject({ status: "failed", backend: "failed" });
  });
});
