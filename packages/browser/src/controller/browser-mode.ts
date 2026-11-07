import { HEADED_SLOW_MO_MS, MAX_SLOW_MO_MS } from "./constants";

export interface BrowserMode {
  readonly isHeaded: boolean;
  readonly slowMoMs: number;
  readonly note?: string;
}

export interface ModeInputs {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly platform: string;
}

function hasDisplay(inputs: ModeInputs): boolean {
  if (inputs.platform === "darwin" || inputs.platform === "win32") return true;
  return Boolean(inputs.env.DISPLAY ?? inputs.env.WAYLAND_DISPLAY);
}

function parseSlowMo(raw: string | undefined): number {
  const parsed = Number(raw);
  if (raw === undefined || raw.trim() === "" || !Number.isFinite(parsed) || parsed < 0) return HEADED_SLOW_MO_MS;
  return Math.min(MAX_SLOW_MO_MS, Math.floor(parsed));
}

export function resolveBrowserMode(inputs: ModeInputs): BrowserMode {
  const { env } = inputs;
  if (env.BROWSER_HEADED !== "true") return { isHeaded: false, slowMoMs: 0 };
  if (env.CI === "true" || env.CI === "1") {
    return { isHeaded: false, slowMoMs: 0, note: "BROWSER_HEADED ignored: CI environment, running headless" };
  }
  if (!hasDisplay(inputs)) {
    return { isHeaded: false, slowMoMs: 0, note: "BROWSER_HEADED ignored: no display available, running headless" };
  }
  return { isHeaded: true, slowMoMs: parseSlowMo(env.BROWSER_SLOW_MO_MS) };
}
