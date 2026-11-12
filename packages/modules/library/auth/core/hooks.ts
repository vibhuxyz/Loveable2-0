import type { AuthUser } from "./types";

export interface PasswordResetRequest {
  readonly email: string;
  readonly resetUrl: string;
}

export interface AuthHooks {
  onUserSignedUp(user: AuthUser): Promise<void> | void;
  onPasswordResetRequested(request: PasswordResetRequest): Promise<void> | void;
}
