import type { LiveViewOptions } from "../live";

export type FailureCode =
  | "invalid-ref"
  | "stale-ref"
  | "blocked-origin"
  | "timeout"
  | "not-found"
  | "failed"
  | "budget-exhausted"
  | "closed";

export type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: FailureCode; readonly message: string };

export interface ActionReport {
  readonly message: string;
  readonly url: string;
  readonly title: string;
  readonly newErrors: number;
  readonly blocked: readonly string[];
  readonly screenshots: readonly string[];
}

export interface ScrollState {
  readonly scrollY: number;
  readonly maxScrollY: number;
}

export type ScrollDirection = "up" | "down" | "top" | "bottom";

export type WaitCondition =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "text-gone"; readonly text: string }
  | { readonly kind: "url-contains"; readonly fragment: string }
  | { readonly kind: "network-idle" };

export interface ControllerOptions {
  readonly allowedOrigins: readonly string[];
  readonly screenshotDir: string;
  readonly isHeaded?: boolean;
  readonly slowMoMs?: number;
  readonly viewport?: { readonly width: number; readonly height: number };
  readonly actionTimeoutMs?: number;
  readonly maxActions?: number;
  readonly signal?: AbortSignal;
  readonly live?: LiveViewOptions;
  readonly onActivity?: (label: string) => void;
}

export interface ConsoleEntry {
  readonly level: string;
  readonly text: string;
}

export interface NetworkEntry {
  readonly method: string;
  readonly url: string;
  readonly resourceType: string;
  readonly status: number | null;
  readonly failure?: string;
}

export interface ActionRecord {
  readonly seq: number;
  readonly action: string;
  readonly target: string;
  readonly status: "ok" | "failed";
  readonly code?: FailureCode;
  readonly message: string;
  readonly durationMs: number;
  readonly url: string;
  readonly screenshots: readonly string[];
}
