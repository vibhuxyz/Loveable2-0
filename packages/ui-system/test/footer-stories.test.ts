import { describe, expect, it } from "bun:test";
import { CarouselContentSchema } from "../patterns/page/content/carousel";
import { FOOTER_VARIANTS, SiteFooterContentSchema } from "../patterns/page/content/footer";

const image = { alt: "A photo", src: "/photo.jpg" };

const footerBase = {
  brand: { name: "Atelier" },
  columns: [{ title: "Shop", links: [{ label: "All", href: "/shop" }] }],
  legal: { copyright: "© 2026 Atelier", links: [] },
};

describe("footer.site variants", () => {
  for (const variant of FOOTER_VARIANTS) {
    it(`${variant}: accepts the base content`, () => {
      expect(SiteFooterContentSchema.safeParse({ ...footerBase, variant }).success).toBe(true);
    });
  }

  it("rejects an unknown variant and unknown social network", () => {
    expect(SiteFooterContentSchema.safeParse({ ...footerBase, variant: "mega" }).success).toBe(false);
    const social = [{ kind: "myspace", label: "M", href: "/m" }];
    expect(SiteFooterContentSchema.safeParse({ ...footerBase, variant: "columns", social }).success).toBe(false);
  });

  it("accepts a showcase and rejects more items than the cap", () => {
    const item = { label: "Dunk", href: "/dunk", image };
    const showcase = (count: number) => ({ heading: "Spotlight", items: Array.from({ length: count }, () => item) });
    expect(SiteFooterContentSchema.safeParse({ ...footerBase, variant: "showcase", showcase: showcase(8) }).success).toBe(true);
    expect(SiteFooterContentSchema.safeParse({ ...footerBase, variant: "showcase", showcase: showcase(200) }).success).toBe(false);
  });
});

describe("carousel.slider stories variant", () => {
  const slide = { title: "Fastest delivery", image, quote: "Arrived cold.", author: { name: "Karan" }, rating: 5, ratingLabel: "(18K)", tag: "Verified" };

  it("accepts testimonial slides with a trust strip", () => {
    const strip = [{ title: "Freshly sourced", body: "Direct from farms", tone: "success" }];
    expect(CarouselContentSchema.safeParse({ variant: "stories", slides: [slide], strip }).success).toBe(true);
  });

  it("rejects a rating above five and an unknown strip tone", () => {
    expect(CarouselContentSchema.safeParse({ variant: "stories", slides: [{ ...slide, rating: 6 }] }).success).toBe(false);
    const strip = [{ title: "T", body: "B", tone: "neon" }];
    expect(CarouselContentSchema.safeParse({ variant: "stories", slides: [slide], strip }).success).toBe(false);
  });
});

describe("carousel.slider banners variant", () => {
  const banner = { title: "Same Iconic Taste", subtitle: "Now in a new avatar", image, action: { label: "Shop now", href: "/shop" }, sponsor: { name: "Lays" } };

  it("accepts promo cards with a sponsor", () => {
    expect(CarouselContentSchema.safeParse({ variant: "banners", slides: [banner] }).success).toBe(true);
  });

  it("rejects a sponsor without a name and unknown sponsor keys", () => {
    expect(CarouselContentSchema.safeParse({ variant: "banners", slides: [{ ...banner, sponsor: {} }] }).success).toBe(false);
    expect(CarouselContentSchema.safeParse({ variant: "banners", slides: [{ ...banner, sponsor: { name: "Lays", url: "x" } }] }).success).toBe(false);
  });
});
