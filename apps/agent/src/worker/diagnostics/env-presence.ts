import { envEntries } from "../workspace-revision";

export interface EnvPresence {
  readonly present: readonly string[];
  readonly missing: readonly string[];
}

export function requiredKeys(exampleText: string): string[] {
  return [...envEntries(exampleText).keys()].sort();
}

export function envPresence(required: readonly string[], available: ReadonlySet<string>): EnvPresence {
  return { present: required.filter((key) => available.has(key)), missing: required.filter((key) => !available.has(key)) };
}
