import { expect, test } from "bun:test";
import { AssetSlotSchema } from "@repo/contracts";
import { expirePhotos, preparePhotos } from "../src/automatic/slots";

const HERO = AssetSlotSchema.parse({
  id: "hero", pageRoute: "/", componentName: "hero", purpose: "hero",
  status: "PENDING", altText: "Watch", suggestedPrompt: "Watch showroom",
});

test("automatic selection starts only for unfilled slots and leaves manual requests alone", () => {
  const existing = { ...HERO, status: "RESOLVED" as const, finalPath: "/existing.jpg" };
  expect(preparePhotos([HERO, existing], "auto")).toEqual([{ ...HERO, autoFill: true }, existing]);
  expect(preparePhotos([HERO], "manual")).toEqual([HERO]);
});

test("timeout keeps resolved photos and skips only unfinished automatic slots", () => {
  const pending = { ...HERO, autoFill: true as const };
  const completed = { ...pending, status: "RESOLVED" as const, finalPath: "/existing.jpg" };
  const slots = [pending, { ...pending, status: "GENERATING" as const }, completed, HERO];
  const expired = expirePhotos(slots);
  expect(expired.map((slot) => slot.status)).toEqual(["SKIPPED", "SKIPPED", "RESOLVED", "PENDING"]);
  expect(expired[2]).toEqual(completed);
  expect(expirePhotos(expired)).toEqual(expired);
});
