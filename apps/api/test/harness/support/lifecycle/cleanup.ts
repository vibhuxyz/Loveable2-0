export type CleanupStep = readonly [label: string, step: () => Promise<unknown> | unknown];

export async function runCleanup(steps: readonly CleanupStep[]): Promise<void> {
  const failures: Error[] = [];
  for (const [label, step] of steps) {
    try {
      await step();
    } catch (error) {
      failures.push(new Error(`cleanup step "${label}" failed: ${error instanceof Error ? error.message : String(error)}`));
    }
  }
  if (failures.length > 0) throw new AggregateError(failures, failures.map((failure) => failure.message).join("; "));
}
