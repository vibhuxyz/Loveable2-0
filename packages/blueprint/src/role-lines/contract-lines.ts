import { readsContracts } from "../contract-task";
import { AUTH_CONTRACT_LINES, CONTRACT_CLIENT_LINES } from "./constants";

const AUTH_TASK_TYPE = "auth";
const CLIENT_TASK_TYPES: ReadonlySet<string> = new Set(["page", "component", "app-shell", "layout", "responsive"]);

export function contractLines(task: { readonly type: string; readonly reads: readonly string[] }): readonly string[] {
  if (!readsContracts(task.reads)) return [];
  const type = task.type.toLowerCase().replaceAll("_", "-");
  if (type === AUTH_TASK_TYPE) return AUTH_CONTRACT_LINES;
  return CLIENT_TASK_TYPES.has(type) ? CONTRACT_CLIENT_LINES : [];
}
