export const REDACTED = "[redacted]";
export const MIN_SECRET_CHARS = 8;
export const SENSITIVE_FIELD_SELECTOR = "input[type=password], [autocomplete*=password], [data-sensitive]";

const HEADER_SECRETS = /^(\s*(?:authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key)\s*:\s*).+$/gim;
const BEARER_TOKEN = /\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{8,}/g;
const URI_CREDENTIALS = /\b([a-z][a-z0-9+.-]*:\/\/)[^\s/:@]+:[^\s/@]+@/gi;
const JSON_SECRET_FIELD = /("(?:password|passwd|secret|token|apiKey|api_key|accessToken|refreshToken|clientSecret|authorization)"\s*:\s*")[^"]*(")/gi;

export function redactKnownValues(text: string, secrets: readonly string[]): string {
  const sorted = [...new Set(secrets)].filter((secret) => secret.length >= MIN_SECRET_CHARS).sort((left, right) => right.length - left.length);
  return sorted.reduce((redacted, secret) => redacted.split(secret).join(REDACTED), text);
}

export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  return redactKnownValues(text, secrets)
    .replace(HEADER_SECRETS, `$1${REDACTED}`)
    .replace(BEARER_TOKEN, `$1 ${REDACTED}`)
    .replace(URI_CREDENTIALS, `$1${REDACTED}@`)
    .replace(JSON_SECRET_FIELD, `$1${REDACTED}$2`);
}
