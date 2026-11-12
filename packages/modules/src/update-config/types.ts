import type { z } from "zod";
import type { UpdateConfigInputSchema } from "./schema";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

export type JsonObject = { readonly [key: string]: JsonValue };

export type UpdateConfigInput = z.infer<typeof UpdateConfigInputSchema>;

export interface ConfigIssue {
  readonly path: string;
  readonly message: string;
}

export type UpdateConfigFailureCode =
  | "INVALID_FILE"
  | "PATCH_TOO_LARGE"
  | "PATCH_NOT_ALLOWED"
  | "INVALID_CONFIG";

export type UpdateConfigResult =
  | { ok: true; file: string; merged: JsonValue }
  | {
      ok: false;
      code: UpdateConfigFailureCode;
      message: string;
      issues: readonly ConfigIssue[];
      omittedIssueCount: number;
    };
