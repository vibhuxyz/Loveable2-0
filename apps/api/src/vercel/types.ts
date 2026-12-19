export interface VercelCredentials {
  readonly accessToken: string;
  readonly teamId: string | null;
}

export type CredentialsFailureCode = "NOT_CONNECTED" | "PLATFORM_NOT_CONFIGURED";

export type CredentialsResult =
  | { ok: true; credentials: VercelCredentials }
  | { ok: false; code: CredentialsFailureCode; message: string };
