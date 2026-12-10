import type { CheckContext } from "../context";
import type { CheckResult } from "../types";
import { runAuthChecks } from "./auth-checks";
import { runCrudChecks } from "./crud-checks";
import { runImageChecks } from "./image-checks";
import { runTodoApiChecks } from "./run-todo-api";
import { runTodoUiChecks } from "./run-todo-ui";

async function runModuleChecks(context: CheckContext): Promise<CheckResult[]> {
  const auth = await runAuthChecks(context);
  const crud = await runCrudChecks(context, auth.customer);
  const images = context.isImageUploadExpected ? await runImageChecks(context, crud.admin, auth.customer) : [];
  return [...auth.results, ...crud.results, ...images];
}

export function runFeatureChecks(context: CheckContext): Promise<CheckResult[]> {
  switch (context.suite) {
    case "modules":
      return runModuleChecks(context);
    case "todo-api":
      return runTodoApiChecks(context);
    case "todo-ui":
      return runTodoUiChecks(context);
    default: {
      const unhandled: never = context.suite;
      throw new Error(`Unknown check suite ${String(unhandled)}`);
    }
  }
}
