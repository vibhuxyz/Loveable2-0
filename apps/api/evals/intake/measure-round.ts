import type { Provider } from "@repo/agent-core";
import type { IntakeQuestion } from "@repo/planner";
import { runIntakeRound } from "../../src/intake";
import { countingProvider } from "./count-calls";

export interface RoundMeasurement {
  readonly questions: readonly IntakeQuestion[];
  readonly complexity: number | undefined;
  readonly modelCalls: number;
  readonly latencyMs: number;
}

function ignoreProgress(): void {}

export async function measureRound(prompt: string, provider: Provider): Promise<RoundMeasurement> {
  const counted = countingProvider(provider);
  const startedAt = performance.now();
  const round = await runIntakeRound({
    request: { prompt },
    projectId: null,
    providers: { questions: counted.provider, reply: counted.provider },
    onProgress: ignoreProgress,
  });
  return {
    questions: round.questions,
    complexity: round.analysis?.complexity,
    modelCalls: counted.callCount(),
    latencyMs: Math.round(performance.now() - startedAt),
  };
}
