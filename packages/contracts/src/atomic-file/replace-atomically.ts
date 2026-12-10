import { randomUUID } from "node:crypto";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { trackActiveTemp } from "./active-temps";
import { ATOMIC_TEMP_MARKER, FILE_MODE_BITS } from "./constants";

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export function isAtomicTempName(name: string): boolean {
  return name.startsWith(".") && name.includes(ATOMIC_TEMP_MARKER);
}

function atomicTempPath(target: string): string {
  return path.join(path.dirname(target), `.${path.basename(target)}${ATOMIC_TEMP_MARKER}${randomUUID()}`);
}

async function existingMode(target: string): Promise<number | undefined> {
  try {
    return (await stat(target)).mode & FILE_MODE_BITS;
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

async function writeDurably(tempPath: string, content: string | Uint8Array, mode: number | undefined): Promise<void> {
  const handle = await open(tempPath, "wx");
  try {
    await handle.writeFile(content);
    if (mode !== undefined) await handle.chmod(mode);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

export async function replaceFileAtomically(target: string, content: string | Uint8Array): Promise<void> {
  await mkdir(path.dirname(target), { recursive: true });
  const mode = await existingMode(target);
  const tempPath = atomicTempPath(target);
  const release = trackActiveTemp(tempPath);
  try {
    await writeDurably(tempPath, content, mode);
    await rename(tempPath, target);
  } catch (error) {
    await rm(tempPath, { force: true });
    throw error;
  } finally {
    release();
  }
}
