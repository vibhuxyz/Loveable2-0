import type { ModelCard, PlatformFeature } from "../types";
import { BRAND_NAME } from "@/shared/components/brand";

export const MODELS: ModelCard[] = [
  {
    name: "Claude Opus 4.6",
    copy: "Plans architecture and writes production code.",
    task: "Build",
    pill: "TOP",
    pillTone: "premium",
    glyph: "✳",
    tint: "text-lime",
  },
  {
    name: "GPT-6 Astra",
    copy: "Long-horizon agent runs with tool use.",
    task: "Agent",
    pill: "NEW",
    pillTone: "accent",
    glyph: "◎",
    tint: "text-blue-bright",
  },
  {
    name: "Gemini 3.7 Flash",
    copy: "Fast edits, refactors and test fixes.",
    task: "Fast",
    pill: "CHEAP",
    pillTone: "neutral",
    glyph: "⚡",
    tint: "text-blue",
  },
  {
    name: `${BRAND_NAME} Schema`,
    copy: "Data modelling, migrations and policies.",
    task: "Database",
    pill: "NATIVE",
    pillTone: "neutral",
    glyph: "▤",
    tint: "text-lime",
  },
  {
    name: `${BRAND_NAME} Vision`,
    copy: "Turns screenshots and Figma frames into UI.",
    task: "Design",
    pill: "BETA",
    pillTone: "neutral",
    glyph: "◳",
    tint: "text-pink-light",
  },
  {
    name: "Sentinel QA",
    copy: "Writes tests, reads traces, repairs failures.",
    task: "Testing",
    pill: "AUTO",
    pillTone: "neutral",
    glyph: "✓",
    tint: "text-blue-bright",
  },
];

export const PLATFORM_FEATURES: PlatformFeature[] = [
  {
    tag: "AUTH",
    name: "Authentication",
    copy: "Email, OAuth, magic links and role-based access generated with your data model.",
    meta: "sessions · MFA · SSO",
  },
  {
    tag: "DATA",
    name: "Databases",
    copy: "MongoDB with Mongoose models the agent writes, validates and seeds for you.",
    meta: "schema · models",
  },
  {
    tag: "FILES",
    name: "Storage",
    copy: "Signed uploads, image transforms and CDN delivery wired into your forms.",
    meta: "S3-compatible",
  },
  {
    tag: "COMPUTE",
    name: "Functions",
    copy: "Server actions, cron jobs and webhooks deployed with the app.",
    meta: "edge + node",
  },
  {
    tag: "SOCKETS",
    name: "Realtime",
    copy: "Presence, live queries and notifications without extra plumbing.",
    meta: "websockets",
  },
  {
    tag: "OPS",
    name: "Observability",
    copy: "Logs, traces, error grouping and usage in the same workspace you build in.",
    meta: "alerts · uptime",
  },
];

export const PRICING_MONTHLY = { pro: "$29", max: "$99" } as const;
export const PRICING_YEARLY = { pro: "$23", max: "$79" } as const;
