import { estimateCostCredits } from "./estimate";
import { loadCostHistory } from "./load-cost-history";

export async function estimateBuildCostCredits(taskTypes: readonly string[]): Promise<number> {
  const history = await loadCostHistory();
  return taskTypes.reduce((sum, type) => sum + estimateCostCredits(history, type), 0);
}
