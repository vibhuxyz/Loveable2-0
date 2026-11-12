import type { Runtime } from "@repo/agent-core";

const NOT_FOUND_MESSAGE = /ENOENT|not found|no such file|does not exist/i;

export async function fileExists(runtime: Runtime, path: string): Promise<boolean> {
  try {
    await runtime.readFile(path);
    return true;
  } catch (error) {
    if (error instanceof Error && NOT_FOUND_MESSAGE.test(error.message)) return false;
    throw error;
  }
}
