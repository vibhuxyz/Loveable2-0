export const FEATURE_BUILD_ENV_KEY = "APPWRIGHT_FEATURE_BUILD";
const ENABLED_VALUE = "1";

export function isFeatureBuildEnabled(env: Readonly<Record<string, string | undefined>>): boolean {
  return env[FEATURE_BUILD_ENV_KEY] === ENABLED_VALUE;
}
