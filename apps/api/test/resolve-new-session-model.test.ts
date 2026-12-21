import { describe, expect, it } from "bun:test";
import { resolveNewSessionModel } from "../src/session-model/resolve";

const usable = (models: readonly string[]) => (model: string) => models.includes(model);

describe("resolveNewSessionModel", () => {
  it("keeps the model or mode the user last chatted with", () => {
    expect(resolveNewSessionModel({ lastUsedModel: "deepseek-chat", plan: "PRO", isUsable: usable(["deepseek-chat"]) })).toBe("deepseek-chat");
    expect(resolveNewSessionModel({ lastUsedModel: "auto", plan: "PRO", isUsable: usable(["auto"]) })).toBe("auto");
  });

  it("starts first-time users on the mode of their plan", () => {
    const start = (plan: "FREE" | "GO" | "PRO" | "MAX") => resolveNewSessionModel({ lastUsedModel: null, plan, isUsable: () => true });
    expect([start("FREE"), start("GO"), start("PRO"), start("MAX")]).toEqual(["auto", "standard", "best", "best"]);
  });

  it("ignores a last-used model that is no longer usable", () => {
    expect(resolveNewSessionModel({ lastUsedModel: "gpt-5.4-mini", plan: "FREE", isUsable: usable(["auto"]) })).toBe("auto");
  });
});
