import type { AvailableModel } from "../session.schema";

const PROVIDER = "OpenRouter";

export const OPENROUTER_MODELS: readonly AvailableModel[] = [
  {
    id: "openrouter/minimax/minimax-m3.1-flash",
    name: "MiniMax M3.1 Flash",
    provider: PROVIDER,
    description: "Open-weight agentic coder, strong on frontend",
    category: "efficient",
  },
  {
    id: "openrouter/deepseek/deepseek-v4-flash",
    name: "DeepSeek V4 Flash",
    provider: PROVIDER,
    description: "Very cheap, fast model for quick edits and checks",
    category: "efficient",
  },
  {
    id: "openrouter/anthropic/claude-haiku-5.5",
    name: "Claude Haiku 5.5",
    provider: PROVIDER,
    description: "Fast, cheap Claude that also reads images",
    category: "efficient",
  },
  {
    id: "openrouter/openai/gpt-6-luna",
    name: "GPT-6 Luna",
    provider: PROVIDER,
    description: "Low-cost OpenAI model for everyday code",
    category: "efficient",
  },
  {
    id: "openrouter/particle-ai/particle-1",
    name: "Particle-1",
    provider: PROVIDER,
    description: "Token-efficient agentic coding model",
    category: "standard",
  },
  {
    id: "openrouter/deepseek/deepseek-v4-pro",
    name: "DeepSeek V4 Pro",
    provider: PROVIDER,
    description: "Open-weight coder with a 1M-token context",
    category: "standard",
  },
  {
    id: "openrouter/anthropic/claude-sonnet-5.5",
    name: "Claude Sonnet 5.5",
    provider: PROVIDER,
    description: "Careful planning and high-quality code",
    category: "standard",
  },
  {
    id: "openrouter/minimax/minimax-m4",
    name: "MiniMax M4",
    provider: PROVIDER,
    description: "Mid-priced coder for page and component work",
    category: "standard",
  },
  {
    id: "openrouter/anthropic/claude-opus-5.5",
    name: "Claude Opus 5.5",
    provider: PROVIDER,
    description: "Highest-capability Claude for hard reasoning",
    category: "frontier",
  },
  {
    id: "openrouter/openai/gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    provider: PROVIDER,
    description: "OpenAI frontier model for integrations and code",
    category: "frontier",
  },
];
