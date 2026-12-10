import { formatSkills } from "@repo/ui-system";
import { loadSkills } from "@repo/ui-system/server";
import { MAX_BROWSER_REPAIRS, isStalled } from "../repair-loop";
import { describeRemaining, planRepair } from "./plan-repair";
import { runAttempt, type BrowserRepairOutcome, type BrowserRepairParams, type LoopContext, type LoopState } from "./repair-attempt";

async function repairSkill(): Promise<string> {
  return formatSkills(await loadSkills(["visual-quality-review"])).text;
}

async function loop(ctx: LoopContext, state: LoopState): Promise<BrowserRepairOutcome> {
  const result = await runAttempt(ctx, state);
  if (result.kind === "done") {
    if (result.outcome === "fixed") {
      const visualNote = state.plan.issues.length > 0 ? " Visual review issues were fixed by the agent but not re-reviewed." : "";
      await ctx.params.persist({ role: "assistant", type: "text", content: `✅ The recheck found no blocking browser problems.${visualNote}` });
    }
    return result.outcome;
  }
  const isLast = state.attempt >= ctx.maxAttempts || isStalled(state.signals, result.next.signals, state.attempt);
  if (!isLast) return loop(ctx, result.next);
  await ctx.params.persist({
    role: "assistant",
    type: "text",
    content: `❌ ${result.remaining.length} browser problem(s) remain after ${state.attempt} repair attempt(s): ${describeRemaining(result.remaining)}.`,
  });
  return result.outcome;
}

export async function runBrowserRepair(params: BrowserRepairParams): Promise<BrowserRepairOutcome> {
  const { check } = params;
  if (!check || check.status !== "checked") return "not-needed";
  const plan = planRepair(check.report.findings, params.issues);
  if (!plan) return "not-needed";
  const ctx = { params, skill: await repairSkill(), maxAttempts: params.maxAttempts ?? MAX_BROWSER_REPAIRS };
  return loop(ctx, { attempt: 1, plan, serverErrors: check.serverErrors });
}
