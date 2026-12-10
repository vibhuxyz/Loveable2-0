import { contentSha256 } from "@repo/agent-core";
import { MAX_RUNTIME_CONFIG_KEYS } from "@repo/contracts";

const ENV_LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/;

export function envEntries(text: string): Map<string, string> {
  const entries = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = ENV_LINE.exec(line);
    const key = match?.[1];
    if (key) entries.set(key, match?.[2] ?? "");
  }
  return entries;
}

export function runtimeConfigSha256(files: readonly { readonly name: string; readonly text: string }[]): string {
  const lines = files.flatMap((file) =>
    [...envEntries(file.text)].map(([key, value]) => `${file.name}:${key}=${contentSha256(value)}`),
  );
  return contentSha256(lines.sort().join("\n"));
}

export function runtimeConfigKeys(files: readonly { readonly text: string }[]): string[] {
  const keys = new Set(files.flatMap((file) => [...envEntries(file.text).keys()]));
  return [...keys].sort().slice(0, MAX_RUNTIME_CONFIG_KEYS);
}
