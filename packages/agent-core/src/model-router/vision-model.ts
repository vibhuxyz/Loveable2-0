import { DEFAULT_VISION_MODEL, VISION_ENV_KEY } from "./constants";

export function visionModel(env: NodeJS.Dict<string> = process.env): string {
  const configured = env[VISION_ENV_KEY]?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_VISION_MODEL;
}
