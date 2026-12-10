import type { Entity, Page } from "@repo/contracts";
import { HOME_ROUTE } from "./constants";

const WORD_SPLIT = /[^a-z0-9]+/;
const CAMEL_BOUNDARY = /([a-z0-9])([A-Z])/g;
const DYNAMIC_SEGMENT = /^\[.*\]$/;
const SIBILANT_END = /(s|x|z|ch|sh)$/;
const CONSONANT_Y_END = /[^aeiou]y$/;

function pluralOf(word: string): string {
  if (CONSONANT_Y_END.test(word)) return `${word.slice(0, -1)}ies`;
  return SIBILANT_END.test(word) ? `${word}es` : `${word}s`;
}

function entityTerms(name: string): ReadonlySet<string> {
  const words = name.replace(CAMEL_BOUNDARY, "$1 $2").toLowerCase().split(WORD_SPLIT).filter(Boolean);
  const joined = words.join("");
  const dashed = words.join("-");
  return new Set([joined, pluralOf(joined), dashed, pluralOf(dashed)]);
}

function routeWords(route: string): string[] {
  return route
    .split("/")
    .filter((segment) => segment.length > 0 && !DYNAMIC_SEGMENT.test(segment))
    .flatMap((segment) => [segment.toLowerCase(), ...segment.toLowerCase().split(WORD_SPLIT)]);
}

function purposeWords(purpose: string): string[] {
  const words = purpose.toLowerCase().split(WORD_SPLIT).filter(Boolean);
  const pairs = words.slice(1).flatMap((word, index) => {
    const previous = words[index] ?? "";
    return [`${previous}-${word}`, `${previous}${word}`];
  });
  return [...words, ...pairs];
}

function longestTermMatched(words: readonly string[], entity: Entity): number {
  const terms = entityTerms(entity.name);
  return Math.max(0, ...words.filter((word) => terms.has(word)).map((word) => word.length));
}

function bestMatch(words: readonly string[], candidates: readonly Entity[]): Entity | undefined {
  const scored = candidates.map((entity) => ({ entity, length: longestTermMatched(words, entity) }));
  const best = scored.reduce<{ entity?: Entity; length: number }>((winner, current) => (current.length > 0 && current.length >= winner.length ? current : winner), { length: 0 });
  return best.entity;
}

export function matchPageEntity(page: Page, candidates: readonly Entity[], homeFallback: Entity | undefined): Entity | undefined {
  const byRoute = bestMatch(routeWords(page.route), candidates);
  if (byRoute) return byRoute;
  const byPurpose = bestMatch(purposeWords(page.purpose), candidates);
  if (byPurpose) return byPurpose;
  return page.route === HOME_ROUTE ? homeFallback : undefined;
}
