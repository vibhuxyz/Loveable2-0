import { copyFile, rm } from "node:fs/promises";
import path from "node:path";
import { $ } from "bun";
import { runBrowserCheck, type BrowserCheckResult } from "@repo/browser";
import type { TurnVerdict } from "@repo/contracts";
import { createLogger } from "@repo/logger";
import { treeOf } from "@repo/tools";
import { verifyWorkspace } from "@repo/verify";
import { sessionBrowserReportPath, workspacePath } from "@repo/workspace";
import { blockingFindings } from "../browser-repair";
import { describeBrowserCheck } from "../describe-browser-check";
import { resolveProjectAppEnv } from "../integrations";
import type { PersistFields } from "../persist";
import { browserStatusOf } from "../testing-agent";
import { decideVerdict } from "../turn-verdict";
import { collectIdentity } from "../workspace-revision";
import type { ReverifyResult } from "./types";

const log = createLogger("verified-merge");
const ENV_FILES = [".env", ".env.local"] as const;
const SHORT_SHA_LENGTH = 12;
const RECHECK_INTRO = "Rechecked the result of combining this work with the latest main.";

export interface ReverifyParams {
  readonly projectId: string;
  readonly sessionId: string;
  readonly repoDir: string;
  readonly envSourceDir: string;
  readonly persist: (fields: PersistFields) => Promise<unknown>;
  readonly isBrowserEnabled: boolean;
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function copyEnvFiles(fromDir: string, toDir: string): Promise<void> {
  await Promise.all(ENV_FILES.map((name) =>
    copyFile(path.join(fromDir, name), path.join(toDir, name)).catch((error: unknown) => {
      if (!isNotFound(error)) throw error;
    }),
  ));
}

async function browserVerdict(params: ReverifyParams, dir: string): Promise<TurnVerdict> {
  const check: BrowserCheckResult | undefined = await runBrowserCheck({
    workspaceDir: dir,
    outputDir: sessionBrowserReportPath(params.projectId, params.sessionId),
    appEnv: await resolveProjectAppEnv(params.projectId),
  }).catch((error: unknown) => {
    log.warn("merge recheck crashed", { sessionId: params.sessionId, reason: error instanceof Error ? error.message : String(error) });
    return undefined;
  });
  if (check) {
    const message = describeBrowserCheck(params.sessionId, check);
    await params.persist({ role: "assistant", type: "text", content: `${RECHECK_INTRO}\n${message.content}`, data: message.data });
  }
  const remaining = check?.status === "checked" ? blockingFindings(check.report.findings).map((finding) => `${finding.route} ${finding.kind}: ${finding.message}`) : [];
  return decideVerdict({
    compilePassed: true,
    compileReasons: [],
    review: { notes: "", browser: browserStatusOf(true, check), repair: "none", remaining, isCancelled: false },
  });
}

async function verdictFor(params: ReverifyParams, dir: string): Promise<TurnVerdict> {
  const results = await verifyWorkspace(dir);
  const failing = results.filter((result) => !result.ok).map((result) => `${result.check} failed on the combined result`);
  if (failing.length > 0) return { kind: "failed", reasons: failing };
  if (!params.isBrowserEnabled) return { kind: "unchecked" };
  return browserVerdict(params, dir);
}

export async function reverifyMerge(params: ReverifyParams, mergeSha: string): Promise<ReverifyResult> {
  const dir = path.join(workspacePath(params.projectId), `merge-check-${mergeSha.slice(0, SHORT_SHA_LENGTH)}`);
  await rm(dir, { recursive: true, force: true });
  const added = await $`git -C ${params.repoDir} worktree add --detach ${dir} ${mergeSha}`.quiet().nothrow();
  if (added.exitCode !== 0) {
    return { verdict: { kind: "blocked", reason: "infrastructure", detail: `cannot check out ${mergeSha} for re-verification` }, tree: "" };
  }
  try {
    await copyEnvFiles(params.envSourceDir, dir);
    const tree = (await treeOf(params.repoDir, mergeSha)) ?? "";
    const verdict = await verdictFor(params, dir);
    return { verdict, tree, ...(verdict.kind === "verified" && tree ? { identity: await collectIdentity(dir, tree) } : {}) };
  } finally {
    await $`git -C ${params.repoDir} worktree remove --force ${dir}`.quiet().nothrow();
    await rm(dir, { recursive: true, force: true });
  }
}
