import type { z } from "zod";
import { classifyAppPath } from "../layout";
import { MAX_PATCH_BYTES, MAX_REPORTED_ISSUES } from "./constants";
import { inspectPatch } from "./inspect-patch";
import { mergeConfigPatch } from "./merge-patch";
import type {
  ConfigIssue,
  JsonObject,
  JsonValue,
  UpdateConfigFailureCode,
  UpdateConfigResult,
} from "./types";

export interface ValidateConfigPatchOptions {
  readonly file: string;
  readonly patch: JsonObject;
  readonly current: JsonValue | undefined;
  readonly schema: z.ZodType;
}

const SETTINGS_LAYERS: ReadonlySet<string> = new Set([
  "module-config",
  "app-config",
  "theme-config",
  "page-config",
]);

function fail(
  code: UpdateConfigFailureCode,
  message: string,
  issues: readonly ConfigIssue[] = [],
): UpdateConfigResult {
  return {
    ok: false,
    code,
    message,
    issues: issues.slice(0, MAX_REPORTED_ISSUES),
    omittedIssueCount: Math.max(0, issues.length - MAX_REPORTED_ISSUES),
  };
}

function formatIssuePath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((formatted, segment) => {
    if (typeof segment === "number") return `${formatted}[${segment}]`;
    return formatted ? `${formatted}.${String(segment)}` : String(segment);
  }, "");
}

export function validateConfigPatch(options: ValidateConfigPatchOptions): UpdateConfigResult {
  const { file, patch, current, schema } = options;
  if (!SETTINGS_LAYERS.has(classifyAppPath(file).layer)) {
    return fail("INVALID_FILE", `Cannot update "${file}": it is not a settings file`);
  }
  if (Buffer.byteLength(JSON.stringify(patch), "utf8") > MAX_PATCH_BYTES) {
    return fail("PATCH_TOO_LARGE", `Patch for "${file}" is larger than ${MAX_PATCH_BYTES} bytes`);
  }
  const problem = inspectPatch(patch);
  if (problem) {
    return fail("PATCH_NOT_ALLOWED", `Patch for "${file}" is not allowed at "${problem.path}"`, [problem]);
  }
  const merged = mergeConfigPatch(current, patch);
  const parsed = schema.safeParse(merged);
  if (parsed.success) return { ok: true, file, merged };
  const issues = parsed.error.issues.map((issue) => ({
    path: formatIssuePath(issue.path),
    message: issue.message,
  }));
  return fail("INVALID_CONFIG", `Patch for "${file}" produces an invalid config`, issues);
}
