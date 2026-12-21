import type { ModelCard } from "../types";
import { BRAND_NAME } from "@/shared/components/brand";

export const MODELS: readonly ModelCard[] = [
  {
    name: "Claude Opus 4.6",
    copy: "Plans architecture and writes production code.",
    task: "Build",
    pill: "TOP",
    pillTone: "premium",
    tint: "text-lime",
  },
  {
    name: "GPT-6 Astra",
    copy: "Long-horizon agent runs with tool use.",
    task: "Agent",
    pill: "NEW",
    pillTone: "accent",
    tint: "text-blue-bright",
  },
  {
    name: "Gemini 3.7 Flash",
    copy: "Fast edits, refactors and test fixes.",
    task: "Fast",
    pill: "CHEAP",
    pillTone: "neutral",
    tint: "text-blue",
  },
  {
    name: `${BRAND_NAME} Schema`,
    copy: "Data modelling, migrations and policies.",
    task: "Database",
    pill: "NATIVE",
    pillTone: "neutral",
    tint: "text-lime",
  },
  {
    name: `${BRAND_NAME} Vision`,
    copy: "Turns screenshots and Figma frames into UI.",
    task: "Design",
    pill: "BETA",
    pillTone: "neutral",
    tint: "text-pink-light",
  },
  {
    name: "Sentinel QA",
    copy: "Writes tests, reads traces, repairs failures.",
    task: "Testing",
    pill: "AUTO",
    pillTone: "neutral",
    tint: "text-blue-bright",
  },
];
