import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AppRunResult } from "./types";

export async function writeResult(resultsRoot: string, runId: string, result: AppRunResult): Promise<string> {
  const directory = path.join(resultsRoot, runId);
  await mkdir(directory, { recursive: true });
  const file = path.join(directory, `${result.appId}.json`);
  await writeFile(file, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  return file;
}
