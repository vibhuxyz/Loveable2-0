import type { BusinessProfile } from "@repo/contracts";
import { presentationFor } from "./presentations";
import { INDUSTRIES } from "./industries";

const MAX_INPUT_CHARS = 4000;
const MAX_FIELD_CHARS = 120;
const OTHER_PRODUCT = /\b(?:marketplace|multi-vendor|dashboard|card game|credit card app|portfolio tracker|portfolio management|saas|directory|crm|editor|editing|simulator|software architecture|(?:home design|floor plan(?:ning)?) (?:app|software)|game|tutorial|stock photo store)\b/i;
const NEGATIVE = /\b(?:no|without|except|exclude|excluding|not|never|nahi|nahin)\b|नहीं/i;
const CLAUSE = /[.!?;\n]|,(?=\s*(?:no|without|not)\b)|\b(?:but|however|instead|lekin)\b/i;
const CHANNELS = [
  ["Message on WhatsApp", /\bwhats[ -]?app\b|व्हाट्सऐप/i],
  ["Fill an enquiry form", /\b(?:enquir(?:y|ies)|inquiry|contact|quote) form\b/i],
  ["Book a visit", /\bbook (?:a |an )?(?:visit|appointment|consultation)\b/i],
  ["Call you", /\b(?:call us|call me|click to call|phone calls?)\b/i],
] as const;

function locationOf(text: string): string | undefined {
  const place = /\b(?:based in|serving|service area:)\s+([\p{L}\p{M}-]+(?: [\p{L}\p{M}-]+){0,2})(?=\s+(?:and|with|for|we)\b|[.,;!\n]|$)/iu;
  return place.exec(text)?.[1];
}

function field(value: string | undefined): string | undefined {
  const clean = value?.replace(/\s+/g, " ").trim().slice(0, MAX_FIELD_CHARS);
  return clean && clean !== "skip" ? clean : undefined;
}

function stated(clauses: readonly string[], pattern: RegExp): boolean {
  const matching = clauses.filter((part) => pattern.test(part));
  return matching.length > 0 && matching.every((part) => !NEGATIVE.test(part));
}

export function businessProfile(prompt: string, answers: Readonly<Record<string, string>> = {}): BusinessProfile | undefined {
  const text = prompt.slice(0, MAX_INPUT_CHARS);
  if (OTHER_PRODUCT.test(text)) return undefined;
  const suggested = presentationFor(text);
  const service = INDUSTRIES.find((entry) => entry.matches.test(text));
  const layout = suggested?.presentation.format === "card" && service ? undefined : suggested;
  const trade = layout ?? service;
  if (!trade) return undefined;
  const clauses = text.split(CLAUSE);
  const services = (layout ? [] : service?.services ?? []).filter(([, pattern]) => stated(clauses, pattern)).map(([label]) => label);
  const name = field(answers["business-name"]);
  const locality = field(answers["service-area"] ?? locationOf(text));
  const action = field(answers["primary-action"]) ?? CHANNELS.find(([, pattern]) => stated(clauses, pattern))?.[0];
  return {
    industry: trade.industry, audience: trade.audience, imagery: trade.imagery, services,
    ...(layout ? { presentation: layout.presentation } : {}),
    ...(name ? { name } : {}),
    ...(locality ? { locality } : {}),
    ...(action ? { action } : {}),
  };
}
