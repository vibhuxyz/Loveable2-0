import { z } from "zod";
import { CampaignBannerContentSchema, FeaturedCollectionContentSchema, MosaicContentSchema, ProductGridContentSchema, ProductRailContentSchema, PromoBarContentSchema, SplitPromoContentSchema } from "./content/commerce";
import { CaseRowContentSchema, CaseStudyContentSchema, CollageContentSchema, ExpandStatementContentSchema, GalleryEditorialContentSchema, IndexListContentSchema, ManifestoContentSchema, MarqueeBandContentSchema, QuoteBandContentSchema, SplitStoryContentSchema, StatsBandContentSchema, StickyStoryContentSchema } from "./content/editorial";
import { BentoContentSchema, ClosingCtaContentSchema, FaqContentSchema, FooterContentSchema, HeroEditorialContentSchema, HeroPlaygroundContentSchema, HeroSpotlightContentSchema, OverlayNavContentSchema } from "./content/layout";
import { CarouselContentSchema } from "./content/carousel";
import { DashboardContentSchema } from "./content/dashboard";
import { CategoriesContentSchema } from "./content/categories";
import { SiteFooterContentSchema } from "./content/footer";
import { ModalContentSchema } from "./content/modal";
import { SiteHeaderContentSchema } from "./content/nav";
import { EmptyStateContentSchema } from "../empty";
import { PricingColumnsContentSchema } from "../pricing";
import { SectionAnimationSchema, SectionLayoutSchema, SectionStyleSchema } from "./section-shell-settings";

export const SECTION_CONTENT_SCHEMAS = {
  "band.marquee": MarqueeBandContentSchema,
  "carousel.slider": CarouselContentSchema,
  "commerce.campaign-banner": CampaignBannerContentSchema,
  "commerce.featured-collection": FeaturedCollectionContentSchema,
  "commerce.mosaic": MosaicContentSchema,
  "commerce.product-grid": ProductGridContentSchema,
  "commerce.product-rail": ProductRailContentSchema,
  "commerce.split-promo": SplitPromoContentSchema,
  "cta.band": ClosingCtaContentSchema,
  "dashboard.shell": DashboardContentSchema,
  "state.empty": EmptyStateContentSchema,
  "faq.stack": FaqContentSchema,
  "features.bento": BentoContentSchema,
  "footer.editorial": FooterContentSchema,
  "categories.browse": CategoriesContentSchema,
  "footer.site": SiteFooterContentSchema,
  "gallery.collage": CollageContentSchema,
  "gallery.editorial": GalleryEditorialContentSchema,
  "hero.editorial": HeroEditorialContentSchema,
  "hero.playground": HeroPlaygroundContentSchema,
  "hero.spotlight": HeroSpotlightContentSchema,
  "modal.dialog": ModalContentSchema,
  "nav.header": SiteHeaderContentSchema,
  "nav.overlay-menu": OverlayNavContentSchema,
  "portfolio.index-list": IndexListContentSchema,
  "promo.bar": PromoBarContentSchema,
  "proof.quote-band": QuoteBandContentSchema,
  "pricing.columns": PricingColumnsContentSchema,
  "statement.manifesto": ManifestoContentSchema,
  "stats.band": StatsBandContentSchema,
  "story.case-row": CaseRowContentSchema,
  "story.case-study": CaseStudyContentSchema,
  "story.expand-statement": ExpandStatementContentSchema,
  "story.split-image": SplitStoryContentSchema,
  "story.sticky-scroll": StickyStoryContentSchema,
} as const satisfies Record<string, z.ZodType>;

export type ContentSectionType = keyof typeof SECTION_CONTENT_SCHEMAS;

export const CONTENT_SECTION_TYPES = Object.keys(SECTION_CONTENT_SCHEMAS) as ContentSectionType[];

type ContentSectionSchema = z.ZodObject<{
  type: z.ZodLiteral<string>;
  settings: z.ZodObject<{
    content: z.ZodType;
    layout: typeof SectionLayoutSchema;
    style: typeof SectionStyleSchema;
    animation: typeof SectionAnimationSchema;
  }>;
}>;

function sectionSchemaFor(type: ContentSectionType): ContentSectionSchema {
  return z.strictObject({
    type: z.literal(type),
    settings: z.strictObject({
      content: SECTION_CONTENT_SCHEMAS[type],
      layout: SectionLayoutSchema,
      style: SectionStyleSchema,
      animation: SectionAnimationSchema,
    }),
  }) as unknown as ContentSectionSchema;
}

export const CONTENT_SECTION_SCHEMAS = CONTENT_SECTION_TYPES.map(sectionSchemaFor);
