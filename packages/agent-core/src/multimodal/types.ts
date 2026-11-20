import type { Attachment, ProjectSpecification } from "@repo/contracts";
import type { UsageMeter } from "../providers/metered";

export interface MultimodalAnalysisInput {
  prompt: string;
  attachments?: readonly Attachment[];
  model?: string;
  signal?: AbortSignal;
  meter?: UsageMeter;
}

export type MultimodalAnalysisErrorCode =
  | "PROVIDER_UNAVAILABLE"
  | "UNSUPPORTED_VISION"
  | "INVALID_SPECIFICATION"
  | "TIMEOUT"
  | "ANALYSIS_FAILED";

export interface MultimodalAnalysisError {
  code: MultimodalAnalysisErrorCode;
  message: string;
  details?: unknown;
}

export type MultimodalAnalysisResult =
  | { ok: true; specification: ProjectSpecification }
  | { ok: false; error: MultimodalAnalysisError };
