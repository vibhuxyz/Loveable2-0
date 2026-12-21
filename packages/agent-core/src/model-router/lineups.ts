import type { ModelModeId } from "@repo/contracts";
import type { ModelStep } from "./types";

const DEEPSEEK_FLASH = "openrouter/deepseek/deepseek-v4-flash";
const DEEPSEEK_PRO = "openrouter/deepseek/deepseek-v4-pro";
const MINIMAX_FLASH = "openrouter/minimax/minimax-m3.1-flash";
const MINIMAX_M4 = "openrouter/minimax/minimax-m4";
const LUNA = "openrouter/openai/gpt-6-luna";
const SOL = "openrouter/openai/gpt-6.2-sol";
const HAIKU = "openrouter/anthropic/claude-haiku-5.5";
const SONNET = "openrouter/anthropic/claude-sonnet-5.5";
const OPUS = "openrouter/anthropic/claude-opus-5.5";

export const MODEL_LINEUPS = {
  auto: {
    planner: DEEPSEEK_PRO,
    hard: HAIKU,
    light: DEEPSEEK_FLASH,
    vision: HAIKU,
    ui: MINIMAX_FLASH,
    auth: HAIKU,
    integration: LUNA,
    data: DEEPSEEK_FLASH,
    coding: LUNA,
    testing: DEEPSEEK_FLASH,
    handoff: DEEPSEEK_FLASH,
  },
  standard: {
    planner: SONNET,
    hard: SONNET,
    light: HAIKU,
    vision: HAIKU,
    ui: MINIMAX_M4,
    auth: SONNET,
    integration: SONNET,
    data: DEEPSEEK_PRO,
    coding: DEEPSEEK_PRO,
    testing: HAIKU,
    handoff: DEEPSEEK_FLASH,
  },
  best: {
    planner: OPUS,
    hard: OPUS,
    light: HAIKU,
    vision: SONNET,
    ui: OPUS,
    auth: OPUS,
    integration: SOL,
    data: SONNET,
    coding: SOL,
    testing: SONNET,
    handoff: HAIKU,
  },
} as const satisfies Record<ModelModeId, Record<ModelStep, string>>;
