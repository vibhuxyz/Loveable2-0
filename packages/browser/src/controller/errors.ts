import type { FailureCode } from "./types";

export class ControllerError extends Error {
  constructor(
    readonly code: FailureCode,
    message: string,
  ) {
    super(message);
    this.name = "ControllerError";
  }
}
