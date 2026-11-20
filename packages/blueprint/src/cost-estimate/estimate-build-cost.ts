import { estimateCostCents } from "./estimate";
import { loadCostHistory } from "./load-cost-history";

export async function estimateBuildCostCents(taskTypes: readonly string[]): Promise<number> {
  const history = await loadCostHistory();
  return taskTypes.reduce((sum, type) => sum + estimateCostCents(history, type), 0);
}
