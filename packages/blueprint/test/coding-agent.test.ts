import { describe, expect, it } from "bun:test";
import { MODEL_LINEUPS } from "@repo/agent-core";
import { codingModelFor, codingProfileFor, delegatedStatus, withCodingBrief } from "../src/coding-agent";

describe("codingProfileFor", () => {
  it("routes pages and auth to different agents and leaves scaffold general", () => {
    expect(codingProfileFor("PAGE").label).toBe("UI Agent");
    expect(codingProfileFor("app_shell").id).toBe("ui");
    expect(codingProfileFor("auth").id).toBe("auth");
    expect(codingProfileFor("payment").id).toBe("integration");
    expect(codingProfileFor("schema").id).toBe("data");
    expect(codingProfileFor("scaffold").brief).toBe("");
  });
});

describe("codingModelFor", () => {
  const env = { OPENROUTER_API_KEY: "x" };

  it("gives each agent the model its mode assigns to that step", () => {
    const options = { plan: "PRO" } as const;
    expect(codingModelFor(codingProfileFor("page"), "best", options, env)).toBe(MODEL_LINEUPS.best.ui);
    expect(codingModelFor(codingProfileFor("payment"), "best", options, env)).toBe(MODEL_LINEUPS.best.integration);
    expect(codingModelFor(codingProfileFor("schema"), "auto", options, env)).toBe(MODEL_LINEUPS.auto.data);
    expect(codingModelFor(codingProfileFor("scaffold"), "standard", options, env)).toBe(MODEL_LINEUPS.standard.coding);
  });

  it("keeps a concrete session model", () => {
    expect(codingModelFor(codingProfileFor("page"), "claude-haiku-5-5", { plan: "FREE" }, env)).toBe("claude-haiku-5-5");
  });
});

describe("withCodingBrief", () => {
  it("prefixes a specialist line and leaves a general task unchanged", () => {
    expect(withCodingBrief("You are the UI agent.", "Task: Home")).toBe("You are the UI agent.\n\nTask: Home");
    expect(withCodingBrief("", "Task: Home")).toBe("Task: Home");
  });
});

describe("delegatedStatus", () => {
  it("names the agents and the running tasks", () => {
    expect(delegatedStatus([])).toBe("Building…");
    expect(delegatedStatus([
      { title: "Home", label: "UI Agent" },
      { title: "Login", label: "Auth Agent" },
    ])).toBe("Delegated to Auth Agent, UI Agent: Home, Login");
  });
});
