export const MODULE_BUILD_ENV_KEY = "APPWRITE_MODULE_BUILD";
const ENABLED_VALUE = "1";

export function isModuleBuildEnabled(env: Readonly<Record<string, string | undefined>>): boolean {
  return env[MODULE_BUILD_ENV_KEY] === ENABLED_VALUE;
}
