import type { TopUpResult } from "@repo/db";
import type { GrantCreditsArgs } from "./parse-args";

export interface Report {
  readonly lines: readonly string[];
  readonly exitCode: 0 | 1;
}

export function reportFor(result: TopUpResult, args: GrantCreditsArgs): Report {
  switch (result.kind) {
    case "granted":
      return {
        exitCode: 0,
        lines: [`Credited ${args.credits} credits ($${args.usd}) to ${args.email}.`, `New balance: ${result.creditsAfter} credits.`],
      };
    case "already_granted":
      return {
        exitCode: 0,
        lines: [
          `Reference "${args.reference}" was already credited (${result.credits} credits to user ${result.userId}). Nothing changed.`,
        ],
      };
    case "user_not_found":
      return { exitCode: 1, lines: [`No user with email ${args.email}. Nothing credited.`] };
    case "rejected":
      return { exitCode: 1, lines: [`Rejected: ${result.reason}. Nothing credited.`] };
    default:
      return assertNever(result);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled top-up result ${JSON.stringify(value)}`);
}
