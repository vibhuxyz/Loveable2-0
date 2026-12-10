import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { evaluationOutcome, type EvaluationOutcome } from "./checks";
import { recheckApp } from "./recheck";
import { APP_SPECS } from "./specs";

const RESULT_FILE = /^(?<appId>[a-z]+(?:-[a-z]+)*)\.json$/;
const StoredResult = z.object({ appId: z.string(), projectId: z.string(), sessionId: z.string() });

export interface RecheckRunInput {
  readonly resultsRoot: string;
  readonly runId: string;
  readonly apiUrl: string;
  readonly onProgress: (line: string) => void;
}

export interface RecheckedApp {
  readonly appId: string;
  readonly outcome: EvaluationOutcome;
}

export async function recheckRun(input: RecheckRunInput): Promise<RecheckedApp[]> {
  const directory = path.join(input.resultsRoot, input.runId);
  const files = (await readdir(directory)).filter((file) => RESULT_FILE.test(file)).sort();
  const outcomes: RecheckedApp[] = [];
  for (const file of files) {
    const stored = StoredResult.parse(JSON.parse(await readFile(path.join(directory, file), "utf8")));
    const spec = APP_SPECS.find((candidate) => candidate.id === stored.appId);
    if (!spec) throw new Error(`Result ${file} is for an unknown app ${stored.appId}`);
    const checked = await recheckApp({
      apiUrl: input.apiUrl,
      projectId: stored.projectId,
      sessionId: stored.sessionId,
      runLabel: input.runId,
      isImageUploadExpected: spec.isImageUploadExpected,
      suite: spec.checks,
      onProgress: (line) => input.onProgress(`${spec.id}: ${line}`),
    });
    const outcome = evaluationOutcome(checked.checks);
    await writeFile(path.join(directory, `${stored.appId}.recheck.json`), `${JSON.stringify({ ...checked, outcome }, null, 2)}\n`, "utf8");
    for (const check of checked.checks) input.onProgress(`${spec.id}:   [${check.status}${check.mandatory ? "" : ", advisory"}] ${check.name} - ${check.detail}`);
    outcomes.push({ appId: stored.appId, outcome });
  }
  return outcomes;
}
