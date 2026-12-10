import { failed, passed, type CheckResult } from "../types";

const SERVER_ERROR_STATUS = 500;
const MAX_LISTED_SERVER_ERRORS = 10;
const CHECK_NAME = "no unexpected HTTP 5xx responses";

export interface ServerErrorLog {
  readonly record: (entry: { readonly method: string; readonly path: string; readonly status: number }) => void;
  readonly check: () => CheckResult;
}

export function createServerErrorLog(): ServerErrorLog {
  const errors: string[] = [];
  return {
    record: ({ method, path, status }) => {
      if (status >= SERVER_ERROR_STATUS) errors.push(`${method} ${path} → ${status}`);
    },
    check: () => {
      if (errors.length === 0) return passed(CHECK_NAME);
      const listed = errors.slice(0, MAX_LISTED_SERVER_ERRORS).join("; ");
      const more = errors.length > MAX_LISTED_SERVER_ERRORS ? ` (+${errors.length - MAX_LISTED_SERVER_ERRORS} more)` : "";
      return failed(CHECK_NAME, `${listed}${more}`);
    },
  };
}
