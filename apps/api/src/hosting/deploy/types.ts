export interface DeployFailure {
  readonly ok: false;
  readonly status: number;
  readonly body: Readonly<Record<string, unknown>>;
}

export interface DeploySuccess {
  readonly ok: true;
  readonly id: string;
  readonly url: string;
  readonly aliasUrl: string | null;
  readonly readyState: string;
  readonly deployedCommit: string;
  readonly verifiedTreeHash: string | null;
}

export type DeployOutcome = DeploySuccess | DeployFailure;

export function deployFailure(status: number, code: string, message: string, details?: unknown): DeployFailure {
  return { ok: false, status, body: { error: { code, message, ...(details === undefined ? {} : { details }) } } };
}
