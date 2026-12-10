import { readFile } from "node:fs/promises";
import path from "node:path";
import { contentSha256 } from "@repo/agent-core";
import { ABSENT_ARTIFACT, type VerificationIdentity } from "@repo/contracts";
import { runtimeConfigKeys, runtimeConfigSha256 } from "./identity";

const LOCKFILES = ["bun.lock", "bun.lockb", "package-lock.json", "pnpm-lock.yaml", "yarn.lock"] as const;
const ENV_FILES = [".env", ".env.local", ".env.production", ".env.production.local"] as const;
const BUILD_ID_FILE = ".next/BUILD_ID";

function isNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
}

async function readIfPresent(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

async function firstPresentSha(dir: string, names: readonly string[]): Promise<string> {
  const contents = await Promise.all(names.map((name) => readIfPresent(path.join(dir, name))));
  const found = contents.find((content) => content !== undefined);
  return found === undefined ? ABSENT_ARTIFACT : contentSha256(found);
}

export function buildIdSha256(dir: string): Promise<string> {
  return firstPresentSha(dir, [BUILD_ID_FILE]);
}

async function envFiles(dir: string): Promise<{ name: string; text: string }[]> {
  const texts = await Promise.all(ENV_FILES.map((name) => readIfPresent(path.join(dir, name))));
  return ENV_FILES.flatMap((name, index) => {
    const text = texts[index];
    return text === undefined ? [] : [{ name, text }];
  });
}

export async function collectIdentity(dir: string, treeHash: string): Promise<VerificationIdentity> {
  const [lockfileSha256, buildId, files] = await Promise.all([firstPresentSha(dir, LOCKFILES), buildIdSha256(dir), envFiles(dir)]);
  return { treeHash, lockfileSha256, buildIdSha256: buildId, runtimeConfigSha256: runtimeConfigSha256(files), runtimeConfigKeys: runtimeConfigKeys(files) };
}
