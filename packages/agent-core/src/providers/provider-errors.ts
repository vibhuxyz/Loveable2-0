const HTTP_STATUS_PATTERN = /request failed:\s*(\d{3})\b/i;
const PAYMENT_REQUIRED_STATUS = 402;
const REQUEST_TIMEOUT_STATUS = 408;
const TOO_EARLY_STATUS = 425;
const TOO_MANY_REQUESTS_STATUS = 429;
const FIRST_SERVER_ERROR_STATUS = 500;
const AUTH_STATUSES: readonly number[] = [401, 403];
const INVALID_STATUSES: readonly number[] = [400, 404, 413, 422];

const BILLING_PATTERNS: readonly RegExp[] = [
  /credits are depleted/i,
  /insufficient_quota/i,
  /insufficient balance/i,
  /credit balance is too low/i,
  /out of credits/i,
  /add billing/i,
];

const QUOTA_PATTERN = /exceeded your current quota/i;
const RETRY_HINT_PATTERN = /retry(?:Delay)?\W|per[- ]minute|rate limit/i;

export const PROVIDER_CREDITS_DEPLETED_NOTICE =
  "⚠️ Our AI provider is temporarily out of capacity on our end — this is not your account balance, which is unaffected. Please try again shortly.";

export function httpStatusOf(message: string): number | undefined {
  const matched = HTTP_STATUS_PATTERN.exec(message)?.[1];
  return matched === undefined ? undefined : Number(matched);
}

export function isProviderCreditsDepleted(message: string): boolean {
  if (httpStatusOf(message) === PAYMENT_REQUIRED_STATUS) return true;
  if (BILLING_PATTERNS.some((pattern) => pattern.test(message))) return true;
  return QUOTA_PATTERN.test(message) && !RETRY_HINT_PATTERN.test(message);
}

export type ProviderFailureKind = "transient" | "credits" | "auth" | "invalid" | "unknown";

const TRANSIENT_PATTERNS: readonly RegExp[] = [
  /rate limit/i,
  /RESOURCE_EXHAUSTED/,
  /temporar(?:y|ily)/i,
  /timeout/i,
  /ETIMEDOUT/,
  /ECONNRESET/,
  /ENOTFOUND/,
  /network/i,
  /unavailable/i,
];

const AUTH_PATTERNS: readonly RegExp[] = [/unauthorized/i, /invalid api key/i, /incorrect api key/i];

const INVALID_PATTERNS: readonly RegExp[] = [/invalid_request/i, /INVALID_ARGUMENT/, /output_unparseable/];

function isTransientStatus(status: number): boolean {
  return (
    status === REQUEST_TIMEOUT_STATUS ||
    status === TOO_EARLY_STATUS ||
    status === TOO_MANY_REQUESTS_STATUS ||
    status >= FIRST_SERVER_ERROR_STATUS
  );
}

function classifyStatus(status: number): ProviderFailureKind | undefined {
  if (AUTH_STATUSES.includes(status)) return "auth";
  if (isTransientStatus(status)) return "transient";
  if (INVALID_STATUSES.includes(status)) return "invalid";
  return undefined;
}

function classifyText(message: string): ProviderFailureKind {
  if (AUTH_PATTERNS.some((pattern) => pattern.test(message))) return "auth";
  if (TRANSIENT_PATTERNS.some((pattern) => pattern.test(message))) return "transient";
  if (INVALID_PATTERNS.some((pattern) => pattern.test(message))) return "invalid";
  return "unknown";
}

export function classifyProviderFailure(message: string): ProviderFailureKind {
  if (isProviderCreditsDepleted(message)) return "credits";
  const status = httpStatusOf(message);
  const fromStatus = status === undefined ? undefined : classifyStatus(status);
  return fromStatus ?? classifyText(message);
}

export function isRetryableProviderFailure(kind: ProviderFailureKind): boolean {
  return kind === "transient";
}

export function isProviderSwitchFailure(kind: ProviderFailureKind): boolean {
  return kind === "credits" || kind === "auth";
}
