export const LIVE_E2B_FLAG = "RUN_LIVE_E2B";
const ENABLED_VALUE = "1";

export function isLiveE2BEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  if (env[LIVE_E2B_FLAG] !== ENABLED_VALUE) return false;
  if (!env.E2B_API_KEY) throw new Error(`${LIVE_E2B_FLAG}=${ENABLED_VALUE} starts real E2B sandboxes and needs E2B_API_KEY`);
  return true;
}
