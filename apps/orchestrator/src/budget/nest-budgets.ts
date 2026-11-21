export interface BudgetLevels {
  userRemainingCredits: number;
  runCapCredits: number;
  runSpentCredits: number;
  taskCapCredits: number;
}

export function runBudgetCredits(
  levels: Pick<BudgetLevels, "userRemainingCredits" | "runCapCredits" | "runSpentCredits">,
): number {
  const runRemaining = levels.runCapCredits - levels.runSpentCredits;
  return Math.max(0, Math.min(levels.userRemainingCredits, runRemaining));
}

export function taskBudgetCredits(levels: BudgetLevels): number {
  return Math.min(runBudgetCredits(levels), Math.max(0, levels.taskCapCredits));
}
