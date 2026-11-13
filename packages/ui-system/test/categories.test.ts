import { describe, expect, it } from "bun:test";
import { CATEGORY_VARIANTS, CategoriesContentSchema } from "../patterns/page/content/categories";

const item = { label: "Sofa", href: "/sofa", image: { alt: "Sofa", src: "/sofa.png" } };

describe("categories.browse", () => {
  for (const variant of CATEGORY_VARIANTS) {
    it(`${variant}: accepts items`, () => {
      expect(CategoriesContentSchema.safeParse({ variant, items: [item] }).success).toBe(true);
    });
  }

  it("accepts groups with a badge and rejects an unknown variant", () => {
    const groups = [{ title: "Grocery", items: [{ ...item, badge: "NEW" }] }];
    expect(CategoriesContentSchema.safeParse({ variant: "grouped", groups }).success).toBe(true);
    expect(CategoriesContentSchema.safeParse({ variant: "mosaic", items: [item] }).success).toBe(false);
  });

  it("caps items, group items and badge length", () => {
    const many = (count: number) => Array.from({ length: count }, () => item);
    expect(CategoriesContentSchema.safeParse({ variant: "plates", items: many(41) }).success).toBe(false);
    expect(CategoriesContentSchema.safeParse({ variant: "grouped", groups: [{ title: "G", items: many(17) }] }).success).toBe(false);
    expect(CategoriesContentSchema.safeParse({ variant: "plates", items: [{ ...item, badge: "x".repeat(17) }] }).success).toBe(false);
  });
});
