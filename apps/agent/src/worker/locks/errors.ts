export class LockOrderError extends Error {
  constructor(acquiring: string, held: string) {
    super(`Lock order violated: cannot take the ${acquiring} lock while holding the ${held} lock`);
    this.name = "LockOrderError";
  }
}

export class LockTimeoutError extends Error {
  constructor(
    readonly lockName: string,
    readonly timeoutMs: number,
  ) {
    super(`Timed out after ${timeoutMs}ms waiting for the ${lockName} lock`);
    this.name = "LockTimeoutError";
  }
}
