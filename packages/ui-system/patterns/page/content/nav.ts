import { z } from "zod";
import { LinkSchema, text } from "./shared";

const MAX_LINKS = 8;
const MAX_CHILDREN = 8;
const MAX_ACTIONS = 5;

export const HEADER_VARIANTS = ["delivery", "location", "fashion", "stacked", "dark"] as const;
export const HEADER_ACTION_KINDS = ["profile", "wishlist", "cart", "app", "search", "offers", "help", "link"] as const;
export const UTILITY_TONES = ["primary", "dark", "muted"] as const;

const HeaderLinkSchema = z.strictObject({
  label: text(40),
  href: text(500),
  badge: text(10).optional(),
  children: z.array(LinkSchema).max(MAX_CHILDREN).optional(),
});

const HeaderActionSchema = z.strictObject({
  kind: z.enum(HEADER_ACTION_KINDS),
  label: text(24),
  href: text(500),
});

export const SiteHeaderContentSchema = z.strictObject({
  variant: z.enum(HEADER_VARIANTS),
  brand: z.strictObject({ name: text(40), href: text(500).optional(), tagline: text(60).optional(), logoSrc: text(500).optional() }),
  links: z.array(HeaderLinkSchema).max(MAX_LINKS),
  search: z.strictObject({ placeholder: text(60) }).optional(),
  actions: z.array(HeaderActionSchema).max(MAX_ACTIONS),
  delivery: z.strictObject({ status: text(60), hours: text(60), address: text(80) }).optional(),
  location: z.strictObject({ label: text(30), value: text(80) }).optional(),
  utility: z.strictObject({ links: z.array(LinkSchema).max(6), tone: z.enum(UTILITY_TONES) }).optional(),
});
