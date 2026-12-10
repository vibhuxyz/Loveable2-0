import type { Budget, Tool } from "@repo/agent-core";
import type { FencedTools } from "../task-run";

export type ContractMismatchKind = "missing-route" | "missing-method" | "unknown-endpoint";

export interface ContractMismatch {
  readonly kind: ContractMismatchKind;
  readonly file: string;
  readonly detail: string;
}

export interface SliceScope {
  readonly routes: readonly string[];
  readonly apiPrefixes: readonly string[];
  readonly uiFiles: readonly string[];
  readonly uiDirs: readonly string[];
}

export interface FeatureCheckRequest {
  readonly featureId: string;
  readonly label: string;
  readonly routes: readonly string[];
  readonly mismatches: readonly ContractMismatch[];
  readonly recheckContract: () => Promise<readonly ContractMismatch[]>;
  readonly allowRepair: boolean;
  readonly budget: Budget;
  readonly signal: AbortSignal;
  readonly fenceTools: (tools: readonly Tool[]) => FencedTools;
}

export type FeatureCheckVerdict =
  | { readonly kind: "passed"; readonly costCredits: number }
  | { readonly kind: "warned"; readonly remaining: readonly string[]; readonly costCredits: number }
  | { readonly kind: "failed"; readonly problems: readonly string[]; readonly costCredits: number };

export type FeatureCheckHandler = (request: FeatureCheckRequest) => Promise<FeatureCheckVerdict>;
