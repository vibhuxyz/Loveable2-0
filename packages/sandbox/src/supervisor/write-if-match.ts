import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { FileWriteIfMatchRequest, FileWriteIfMatchResponse } from "../contract/types";
import { resolveSafePath } from "./fence";

type FileVersion = FileWriteIfMatchRequest["expected"];

const pathTails = new Map<string, Promise<void>>();

async function withPathLock<T>(path: string, work: () => Promise<T>): Promise<T> {
  const previous = pathTails.get(path) ?? Promise.resolve();
  let release = (): void => {};
  const tail = previous.then(() => new Promise<void>((resolve) => {
    release = resolve;
  }));
  pathTails.set(path, tail);
  await previous;
  try {
    return await work();
  } finally {
    release();
    if (pathTails.get(path) === tail) pathTails.delete(path);
  }
}

async function currentVersion(path: string): Promise<FileVersion> {
  if (!existsSync(path)) return { kind: "absent" };
  const content = await readFile(path);
  return { kind: "sha256", sha256: createHash("sha256").update(content).digest("hex") };
}

function matches(current: FileVersion, expected: FileVersion): boolean {
  if (current.kind === "absent" || expected.kind === "absent") return current.kind === expected.kind;
  return current.sha256 === expected.sha256;
}

async function replaceAtomically(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, content, "utf8");
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

export function handleFileWriteIfMatch(sandboxRoot: string, req: FileWriteIfMatchRequest): Promise<FileWriteIfMatchResponse> {
  const safePath = resolveSafePath(sandboxRoot, req.path);
  return withPathLock(safePath, async () => {
    const current = await currentVersion(safePath);
    if (!matches(current, req.expected)) return { kind: "conflict", current };
    await replaceAtomically(safePath, req.content);
    return { kind: "written", sha256: createHash("sha256").update(req.content, "utf8").digest("hex") };
  });
}
