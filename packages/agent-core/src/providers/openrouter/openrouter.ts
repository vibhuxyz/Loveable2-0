export const OPENROUTER_PREFIX = "openrouter/";
export const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
export const OPENROUTER_LIST_URL = "https://openrouter.ai/api/v1/models";

const VISION_VENDORS = ["anthropic/", "google/", "openai/gpt-5", "openai/gpt-6"] as const;

export function isOpenRouterModel(modelId: string): boolean {
  return modelId.startsWith(OPENROUTER_PREFIX);
}

export function toOpenRouterSlug(modelId: string): string {
  return isOpenRouterModel(modelId) ? modelId.slice(OPENROUTER_PREFIX.length) : modelId;
}

export function openRouterSupportsVision(modelId: string): boolean {
  const slug = toOpenRouterSlug(modelId);
  return VISION_VENDORS.some((vendor) => slug.startsWith(vendor));
}
