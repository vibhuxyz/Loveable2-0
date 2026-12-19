import type { Tool } from "@repo/agent-core";
import {
  editFileArgs,
  editFileTool,
  listFilesArgs,
  listFilesTool,
  readFileArgs,
  readFileTool,
  writeFileArgs,
  writeFileTool,
} from "./fs";
import { ejectArgs, ejectTool } from "./eject";
import { integrationContractArgs, integrationContractTool } from "./integration-contract";
import { grepArgs, grepTool } from "./search";
import { updateConfigArgs, updateConfigTool } from "./update-config";
import { bashArgs, execBash } from "./shell";

export * from "./fence";
export * from "./untrusted";
export * from "./fs";
export * from "./shell";
export * from "./search";
export * from "./git";
export { ejectArgs, ejectTool } from "./eject";
export { isNotFoundError, readAppConfig, type AppConfigState } from "./module-project";
export { updateConfigArgs, updateConfigTool } from "./update-config";
export {
  ConflictResolution,
  ConflictSide,
  ResolveConflictsRequest,
  detectConflicts,
  resolveConflicts,
  withRepoLock,
} from "./conflict";
export type { ConflictFile, ConflictReport, ResolveResult } from "./conflict";
export { guardTools, type RunGuardStats } from "./run-guard";
export {
  MAIN_BRANCH,
  MAIN_REF,
  advanceMain,
  createMergeCommit,
  planMerge,
  revParse,
  runGit,
  treeOf,
  type AdvanceInput,
  type GitResult,
  type AdvanceResult,
  type MergeCommitInput,
  type MergeCommitResult,
  type MergePlan,
} from "./verified-merge";
export {
  commitTurn,
  revertTurn,
  type CommitTurnResult,
  type MainOutcome,
  type RevertTurnInput,
  type RevertTurnResult,
} from "./turn-commit";

export const TOOLS_VERSION = "0.0.0";

export function hello(): { message: string } {
  return { message: "hello from @repo/tools" };
}

export const listFiles: Tool = {
  name: "list_files",
  description: "List files under a workspace-relative directory.",
  capabilityHint: "Inspect workspace file tree and discover existing structure.",
  args: listFilesArgs,
  executionMode: "parallel",
  execute: (args, ctx) => listFilesTool(listFilesArgs.parse(args), ctx.runtime),
};

export const readFile: Tool = {
  name: "read_file",
  description: "Read a workspace-relative file with line numbers. Long files come in windows of whole lines; pass startLine (and optionally lineCount) to read the next window.",
  capabilityHint: "Read existing code and configuration before making changes.",
  args: readFileArgs,
  executionMode: "parallel",
  execute: (args, ctx) => readFileTool(readFileArgs.parse(args), ctx.runtime, ctx.fileVersions),
};

export const writeFile: Tool = {
  name: "write_file",
  description: "Write (overwrite) a workspace-relative file.",
  capabilityHint: "Create new components, styles, or overwrite files cleanly.",
  args: writeFileArgs,
  executionMode: "sequential",
  execute: (args, ctx) => writeFileTool(writeFileArgs.parse(args), ctx.runtime, ctx.fileVersions),
};

export const editFile: Tool = {
  name: "edit_file",
  description:
    "Replace an exact, unique substring in a workspace-relative file. Throws if oldString is missing or ambiguous.",
  capabilityHint: "Surgically patch existing files without altering untouched code.",
  args: editFileArgs,
  executionMode: "sequential",
  execute: (args, ctx) => editFileTool(editFileArgs.parse(args), ctx.runtime, ctx.fileVersions),
};

export const updateConfig: Tool = {
  name: "update_config",
  description:
    "Change settings in a prebuilt module's settings file (for example src/page-configs/home.page.ts). Send only the values to change as a patch: objects merge, arrays and values replace. The result is checked against the module's schema and an invalid patch returns the exact path and message.",
  capabilityHint: "Change layout, style, animation or content of prebuilt sections without editing their code.",
  args: updateConfigArgs,
  executionMode: "sequential",
  execute: (args, ctx) => updateConfigTool(updateConfigArgs.parse(args), ctx.runtime),
};

export const eject: Tool = {
  name: "eject",
  description:
    'Unlock one prebuilt section group (for example "hero") or module for normal code edits when no setting covers the change. Records it in src/app.config.ts. Loveable2.0 stops updating what you eject, so prefer update_config.',
  capabilityHint: "Escape hatch for changes that prebuilt sections cannot express through settings.",
  args: ejectArgs,
  executionMode: "sequential",
  execute: (args, ctx) => ejectTool(ejectArgs.parse(args), ctx.runtime),
};

export const grep: Tool = {
  name: "grep",
  description: "Search for an extended regular expression under a workspace-relative path. Use a|b for alternatives.",
  capabilityHint: "Search code identifiers, imports, or text across the workspace.",
  args: grepArgs,
  executionMode: "parallel",
  execute: (args, ctx) => grepTool(grepArgs.parse(args), ctx.runtime),
};

export const getIntegrationContract: Tool = {
  name: "get_integration_contract",
  description: "Get the exact contract for a provider: gateway routes with request and response fields, or how to build it inside the app, and the env variables it needs.",
  capabilityHint: "Look up gateway routes and env variables before writing integration code.",
  args: integrationContractArgs,
  executionMode: "parallel",
  execute: async (args) => integrationContractTool(integrationContractArgs.parse(args)),
};

export const bash: Tool = {
  name: "bash",
  description: "Run a shell command as an argv array, workspace-scoped.",
  capabilityHint:
    "Run commands (strictly guarded by deps.allow.json — unauthorized npm installs blocked).",
  args: bashArgs,
  executionMode: "sequential",
  execute: (args, ctx) => execBash(bashArgs.parse(args), ctx.runtime),
};

export const ALL_TOOLS: Tool[] = [
  listFiles,
  readFile,
  writeFile,
  editFile,
  updateConfig,
  eject,
  grep,
  getIntegrationContract,
  bash,
];

/**
 * Dynamically formats all registered tools and their capabilities for use in
 * system prompts, planners, and prompt enhancers. Automatically reflects any
 * new tools added to ALL_TOOLS without modifying prompt templates.
 */
export function describeTools(tools: Tool[] = ALL_TOOLS): string {
  return tools
    .map((t) => {
      const hint = t.capabilityHint ? ` (${t.capabilityHint})` : "";
      return `- \`${t.name}\`: ${t.description}${hint}`;
    })
    .join("\n");
}
export {
  JournalConflictError,
  JournaledRuntime,
  hostConflictProbe,
  isJournalConflict,
  mutationKey,
  reconcileConflicts,
  recoverPendingMutations,
  type BlockingConflict,
  type ConflictReconciliation,
  type RecoveryReport,
  type UnrecoverableMutation,
} from "./mutation-journal";
export {
  differingPaths,
  execInDir,
  execViaRuntime,
  snapshotTree,
  type ExecArgv,
  type ExecResult,
  type SnapshotResult,
  type TreeSnapshot,
} from "./tree-snapshot";
