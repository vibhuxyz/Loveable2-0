import { ON_IMAGE_SCRIM_CLASS, ON_IMAGE_SCRIM_STRONG_CLASS } from "../shared/on-image";
import type { HeroCinematicLayout, HeroCinematicStyle } from "./cinematic-hero.settings";

export const ACTION_BASE_CLASS =
  "inline-flex h-12 items-center px-7 text-sm font-semibold uppercase tracking-wider transition-transform duration-150 ease-out motion-safe:active:scale-96 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";

export const TITLE_CLASS =
  "max-w-3xl font-heading text-5xl font-bold uppercase leading-none tracking-tight text-balance md:text-7xl";

export const HEIGHT_CLASS = {
  full: "min-h-svh",
  tall: "min-h-176",
  medium: "min-h-128",
} as const satisfies Record<HeroCinematicLayout["height"], string>;

export const ALIGN_CLASS = {
  start: { section: "items-end", text: "", actions: "" },
  center: { section: "items-center", text: "mx-auto text-center", actions: "justify-center" },
} as const satisfies Record<HeroCinematicLayout["align"], { section: string; text: string; actions: string }>;

export const SCRIM_CLASS = {
  standard: ON_IMAGE_SCRIM_CLASS,
  strong: ON_IMAGE_SCRIM_STRONG_CLASS,
} as const satisfies Record<HeroCinematicStyle["scrim"], string>;
