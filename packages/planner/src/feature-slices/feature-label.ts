import { ACCOUNT_ID, AUTH_ID, ENTITY_ID_PREFIX, FINISH_ID, FOUNDATION_ID, PAGES_ID } from "./constants";

const FIXED_LABELS: ReadonlyMap<string, string> = new Map([
  [FOUNDATION_ID, "Foundation"],
  [AUTH_ID, "Authentication"],
  [ACCOUNT_ID, "Account settings"],
  [PAGES_ID, "Other pages"],
  [FINISH_ID, "Navigation and finishing"],
]);

const CAMEL_BOUNDARY = /([a-z0-9])([A-Z])/g;

export function featureLabel(featureId: string, entityName?: string): string {
  const fixed = FIXED_LABELS.get(featureId);
  if (fixed) return fixed;
  const name = entityName ?? featureId.slice(ENTITY_ID_PREFIX.length);
  return `${name.replace(CAMEL_BOUNDARY, "$1 $2")} management`;
}
