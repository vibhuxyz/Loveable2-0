import { parseArgs } from "node:util";
import { parseUsdToCredits } from "@repo/db";

export const USAGE = 'usage: bun run grant-credits --email <user> --usd <amount> --reference "<payment reference>" [--operator <name>]';

export interface GrantCreditsArgs {
  readonly email: string;
  readonly usd: string;
  readonly credits: number;
  readonly reference: string;
  readonly operator: string;
}

export type ParsedArgs =
  | { readonly kind: "ok"; readonly args: GrantCreditsArgs }
  | { readonly kind: "invalid"; readonly reason: string };

const OPTIONS = {
  email: { type: "string" },
  usd: { type: "string" },
  reference: { type: "string" },
  operator: { type: "string" },
} as const;

export function parseGrantArgs(argv: readonly string[], defaultOperator: string): ParsedArgs {
  let values: { email?: string; usd?: string; reference?: string; operator?: string };
  try {
    values = parseArgs({ args: [...argv], options: OPTIONS, strict: true }).values;
  } catch (error) {
    return { kind: "invalid", reason: error instanceof Error ? error.message : "unreadable arguments" };
  }
  const { email, usd, reference } = values;
  if (!email || !usd || !reference) return { kind: "invalid", reason: "--email, --usd and --reference are all required" };
  const amount = parseUsdToCredits(usd);
  if (amount.kind === "invalid") return { kind: "invalid", reason: amount.reason };
  const operator = values.operator?.trim() || defaultOperator;
  return { kind: "ok", args: { email, usd, credits: amount.credits, reference, operator } };
}
