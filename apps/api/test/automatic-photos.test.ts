import { expect, test } from "bun:test";
import { AssetSlotSchema } from "@repo/contracts";
import { pendingPhotos } from "../src/assets/automatic/pending";
import { stockSearchQuery } from "../src/assets/stock-query";

function photo(id: string, status: string) {
  return AssetSlotSchema.parse({
    id, pageRoute: "/", componentName: id, purpose: "hero", autoFill: true,
    altText: "Steel watch", suggestedPrompt: "Generate a photo for a watch shop for the hero. The page is: Watches. slim style, primary blue.",
    status,
  });
}

test("only unclaimed automatic slots are eligible, in plan order", () => {
  const pending = photo("main", "PENDING");
  const manual = { ...pending, autoFill: undefined };
  const slots = [manual, photo("saved", "RESOLVED"), pending, photo("other", "PENDING"), photo("done", "SKIPPED")];
  expect(pendingPhotos(slots).map((slot) => slot.id)).toEqual(["main", "other"]);
  expect(pendingPhotos([photo("busy", "GENERATING"), pending])).toEqual([]);
});

test("stock search keeps business keywords and uses curated photographic styles only", () => {
  const hero = photo("hero", "PENDING");
  const query = stockSearchQuery({ ...hero, suggestedPrompt: hero.suggestedPrompt + " <imagery>Macro steel, private instructions</imagery>" });
  expect(query).toContain("watch");
  expect(query).toContain("macro");
  expect(query).not.toContain("private");
});
