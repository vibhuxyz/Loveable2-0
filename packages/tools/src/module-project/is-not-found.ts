const NOT_FOUND_MESSAGE = /ENOENT|not found|no such file|does not exist/i;

export function isNotFoundError(error: unknown): boolean {
  return error instanceof Error && NOT_FOUND_MESSAGE.test(error.message);
}
