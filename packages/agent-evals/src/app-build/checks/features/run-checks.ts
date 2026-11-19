import { runAuthChecks } from "./auth-checks";
import type { CheckContext } from "../context";
import { runCrudChecks } from "./crud-checks";
import { runImageChecks } from "./image-checks";
import type { CheckResult } from "../types";

export async function runFeatureChecks(context: CheckContext): Promise<CheckResult[]> {
  const auth = await runAuthChecks(context);
  const crud = await runCrudChecks(context, auth.customer);
  const images = context.isImageUploadExpected ? await runImageChecks(context, crud.admin, auth.customer) : [];
  return [...auth.results, ...crud.results, ...images];
}
