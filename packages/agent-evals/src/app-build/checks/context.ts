import type { CheckSuite } from "../specs";
import type { HttpSession, RestartResult } from "./support";

export interface CheckContext {
  readonly baseUrl: string;
  readonly workspaceDir: string;
  readonly projectEnv: Readonly<Record<string, string>>;
  readonly runLabel: string;
  readonly isImageUploadExpected: boolean;
  readonly suite: CheckSuite;
  readonly restartApp?: () => Promise<RestartResult>;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export interface SignedInUser {
  readonly credentials: Credentials;
  readonly session: HttpSession;
}
