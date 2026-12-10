import { CREDITS_PER_USD, MAX_TOP_UP_USD } from "@repo/contracts";

const USD_PATTERN = /^(\d{1,9})(?:\.(\d{1,6}))?$/;
const CREDIT_DECIMALS = String(CREDITS_PER_USD).length - 1;
const MAX_TOP_UP_CREDITS = MAX_TOP_UP_USD * CREDITS_PER_USD;

export type UsdParseResult =
  | { readonly kind: "ok"; readonly credits: number }
  | { readonly kind: "invalid"; readonly reason: string };

export function parseUsdToCredits(text: string): UsdParseResult {
  const match = USD_PATTERN.exec(text.trim());
  if (!match) return { kind: "invalid", reason: `"${text}" is not a dollar amount like 25 or 12.50` };
  const wholeDollars = Number(match[1]);
  const fractionCredits = Number((match[2] ?? "").padEnd(CREDIT_DECIMALS, "0"));
  const credits = wholeDollars * CREDITS_PER_USD + fractionCredits;
  if (credits <= 0) return { kind: "invalid", reason: "amount must be greater than zero" };
  if (credits > MAX_TOP_UP_CREDITS) return { kind: "invalid", reason: `amount cannot exceed $${MAX_TOP_UP_USD}` };
  return { kind: "ok", credits };
}
