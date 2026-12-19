const MAX_LOGIN_CODE_CHARS = 2_048;
const DEFAULT_OAUTH_ERROR = "Sign-in failed. Try again.";

const OAUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  PROVIDER_NOT_CONFIGURED: "That sign-in option isn't set up yet. Use your email instead.",
  INVALID_STATE: "Sign-in expired or was started in another browser. Try again.",
  PROVIDER_DENIED: "Sign-in was cancelled.",
  TOKEN_EXCHANGE_FAILED: "The provider didn't finish signing you in. Try again.",
  PROFILE_FAILED: "Couldn't read your profile from the provider. Try again.",
  EMAIL_NOT_VERIFIED: "Your account has no verified email. Verify it with the provider, then try again.",
};

export type OAuthReturn =
  | { kind: "none" }
  | { kind: "code"; code: string }
  | { kind: "error"; message: string };

export function readOAuthReturn(hash: string): OAuthReturn {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const code = params.get("oauth_code");
  if (code && code.length <= MAX_LOGIN_CODE_CHARS) return { kind: "code", code };
  const error = params.get("oauth_error");
  if (error === null) return { kind: "none" };
  return { kind: "error", message: OAUTH_ERROR_MESSAGES[error] ?? DEFAULT_OAUTH_ERROR };
}
