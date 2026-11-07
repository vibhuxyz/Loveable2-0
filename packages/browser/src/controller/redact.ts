import { MAX_LOG_VALUE_CHARS, REDACTED } from "./constants";

const SENSITIVE_NAME = /pass(word|wd|code)?|secret|token|card|cvv|cvc|ssn|otp|pin\b|api[-_ ]?key|auth/i;
const SENSITIVE_TYPES = new Set(["password"]);
const SECRET_QUERY_KEYS = /token|key|secret|password|auth|session|code|signature/i;

export interface FieldIdentity {
  readonly inputType: string;
  readonly name: string;
  readonly label: string;
}

export function isSensitiveField(field: FieldIdentity): boolean {
  if (SENSITIVE_TYPES.has(field.inputType.toLowerCase())) return true;
  return SENSITIVE_NAME.test(field.name) || SENSITIVE_NAME.test(field.label);
}

export function describeValue(value: string, isSensitive: boolean): string {
  if (isSensitive) return REDACTED;
  const flat = value.replace(/\s+/g, " ");
  return flat.length > MAX_LOG_VALUE_CHARS ? `${flat.slice(0, MAX_LOG_VALUE_CHARS)}…` : flat;
}

export function redactUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    if (url.origin === "null") return url.protocol;
    const params = [...url.searchParams.keys()];
    if (params.length === 0) return `${url.origin}${url.pathname}`;
    const shown = params.map((key) => (SECRET_QUERY_KEYS.test(key) ? `${key}=${REDACTED}` : key));
    return `${url.origin}${url.pathname}?${shown.join("&")}`;
  } catch (error) {
    if (error instanceof TypeError) return rawUrl.slice(0, MAX_LOG_VALUE_CHARS);
    throw error;
  }
}
