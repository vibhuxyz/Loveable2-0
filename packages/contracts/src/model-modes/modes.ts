import type { AvailableModel, ModelCategory } from "../session.schema";

export const MODEL_MODE_IDS = ["auto", "standard", "best"] as const;
export type ModelModeId = (typeof MODEL_MODE_IDS)[number];

const MODE_PROVIDER = "Loveable2.0";

export const MODEL_MODES = {
  auto: {
    id: "auto",
    name: "Auto",
    provider: MODE_PROVIDER,
    description: "Low-cost models for each step",
    category: "efficient",
  },
  standard: {
    id: "standard",
    name: "Standard",
    provider: MODE_PROVIDER,
    description: "Stronger design and code",
    category: "standard",
  },
  best: {
    id: "best",
    name: "Best",
    provider: MODE_PROVIDER,
    description: "Frontier models for key steps",
    category: "frontier",
  },
} as const satisfies Record<ModelModeId, AvailableModel & { category: ModelCategory }>;

export function modelModeOf(modelId: string): ModelModeId | undefined {
  return MODEL_MODE_IDS.find((mode) => mode === modelId);
}

export function isModelMode(modelId: string): modelId is ModelModeId {
  return modelModeOf(modelId) !== undefined;
}
