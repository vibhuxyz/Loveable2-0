import type { Runtime } from "@repo/agent-core";
import {
  UpdateConfigInputSchema,
  formatConfigFile,
  parseConfigFile,
  validateConfigPatch,
  type UpdateConfigInput,
  type UpdateConfigResult,
} from "@repo/modules";
import { isNotFoundError } from "../module-project";
import { wrapUntrusted } from "../untrusted";
import { configSchemaFor, protectedKeysFor } from "./config-schemas";

export const updateConfigArgs = UpdateConfigInputSchema;

type Failure = Extract<UpdateConfigResult, { ok: false }>;

function describeFailure(failure: Failure): string {
  const issues = failure.issues.map((issue) => `- ${issue.path || "(root)"}: ${issue.message}`);
  const omitted = failure.omittedIssueCount > 0 ? [`(+${failure.omittedIssueCount} more)`] : [];
  return [`${failure.code}: ${failure.message}`, ...issues, ...omitted].join("\n");
}

async function readSettingsFile(file: string, runtime: Runtime): Promise<string> {
  try {
    return await runtime.readFile(file);
  } catch (error) {
    if (isNotFoundError(error)) throw new Error(`Cannot update "${file}": the settings file does not exist`);
    throw error;
  }
}

export async function updateConfigTool(args: UpdateConfigInput, runtime: Runtime): Promise<string> {
  const { file, patch } = args;
  const schema = configSchemaFor(file);
  if (!schema) throw new Error(`Cannot update "${file}": it has no settings schema`);
  const protectedKey = protectedKeysFor(file).find((key) => key in patch);
  if (protectedKey) throw new Error(`Cannot update "${file}": "${protectedKey}" is not changed through update_config`);
  const parsed = parseConfigFile(await readSettingsFile(file, runtime));
  if (!parsed.ok) throw new Error(`Cannot update "${file}": the file ${parsed.reason}`);
  const result = validateConfigPatch({ file, patch, current: parsed.parts.value, schema });
  if (!result.ok) throw new Error(describeFailure(result));
  await runtime.writeFile(file, formatConfigFile({ ...parsed.parts, value: result.merged }));
  return wrapUntrusted(`update_config:${file}`, `updated ${file}`);
}
