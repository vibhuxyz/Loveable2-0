import { z } from "zod";

export const BLOCK_REASONS = [
  "app-did-not-start",
  "browser-check-skipped",
  "browser-check-crashed",
  "recheck-unavailable",
  "workspace-out-of-sync",
  "changed-during-verify",
  "changed-after-verify",
  "main-advanced-reverify-failed",
  "route-root-shadowed",
  "fence-restore-failed",
  "provisioning",
  "provider",
  "infrastructure",
  "cancelled",
] as const;

export type BlockReason = (typeof BLOCK_REASONS)[number];

export type TurnVerdict =
  | { readonly kind: "verified" }
  | { readonly kind: "unchecked" }
  | { readonly kind: "failed"; readonly reasons: readonly string[] }
  | { readonly kind: "blocked"; readonly reason: BlockReason; readonly detail?: string };

export const STORED_VERDICT_KINDS = ["legacy", "verified", "unchecked", "failed", "blocked"] as const;

export const StoredVerdictKindSchema = z.enum(STORED_VERDICT_KINDS);

export type StoredVerdictKind = z.infer<typeof StoredVerdictKindSchema>;

export type CommitVerdictKind = StoredVerdictKind | "unknown";
