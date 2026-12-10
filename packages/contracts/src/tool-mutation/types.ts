export type MutationStatus = "pending" | "applied" | "abandoned" | "conflicted";

export interface MutationStart {
  readonly mutationKey: string;
  readonly sessionId: string;
  readonly path: string;
  readonly preVersion: string;
  readonly postSha256: string;
  readonly content: string;
}

export interface StoredMutation {
  readonly mutationKey: string;
  readonly path: string;
  readonly preVersion: string;
  readonly postSha256: string;
  readonly status: MutationStatus;
}

export interface PendingMutation extends StoredMutation {
  readonly content: string;
}

export type BeginResult = { readonly kind: "started" } | { readonly kind: "exists"; readonly mutation: StoredMutation };

export type SettledStatus = Exclude<MutationStatus, "pending">;

export interface MutationJournal {
  begin(start: MutationStart): Promise<BeginResult>;
  settle(mutationKey: string, status: SettledStatus): Promise<void>;
}
