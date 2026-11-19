import type { HttpSession } from "./support";

export interface CheckContext {
  readonly baseUrl: string;
  readonly workspaceDir: string;
  readonly projectEnv: Readonly<Record<string, string>>;
  readonly runLabel: string;
  readonly isImageUploadExpected: boolean;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export interface SignedInUser {
  readonly credentials: Credentials;
  readonly session: HttpSession;
}
