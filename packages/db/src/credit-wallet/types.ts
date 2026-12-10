import type { GRANT_KINDS } from "./constants";

export type GrantKind = (typeof GRANT_KINDS)[number];

export interface HoldState {
  readonly remainingCredits: number;
  readonly spendableCredits: number;
}

export interface GrantInput {
  readonly userId: string;
  readonly kind: GrantKind;
  readonly credits: number;
  readonly idempotencyKey: string;
  readonly note?: string;
}

export type GrantResult =
  | { readonly kind: "granted"; readonly creditsAfter: number }
  | { readonly kind: "duplicate"; readonly creditsAfter: number }
  | { readonly kind: "rejected"; readonly reason: string };

export interface LedgerBalance {
  readonly grantedCredits: number;
  readonly usedCredits: number;
  readonly balanceCredits: number;
}
