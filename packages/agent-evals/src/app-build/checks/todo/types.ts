import type { Credentials } from "../context";
import type { HttpSession, ServerErrorLog } from "../support";

export interface TodoCheckContext {
  readonly baseUrl: string;
  readonly runLabel: string;
  readonly serverErrors: ServerErrorLog;
  readonly newSession: (cookies?: ReadonlyMap<string, string>) => HttpSession;
}

export interface SignedInAccount {
  readonly credentials: Credentials;
  readonly session: HttpSession;
}
