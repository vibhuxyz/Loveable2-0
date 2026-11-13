import { z } from "zod";
import { BODY_CHARS, LinkSchema, MediaImageSchema, text } from "./shared";

const MAX_COLUMNS = 5;
const MAX_LINKS = 10;
const MAX_SOCIAL = 6;
const MAX_PAYMENTS = 8;
const MAX_SERVICE = 4;
const MAX_CONTACT = 4;
const MAX_SHOWCASE = 16;

export const FOOTER_VARIANTS = ["newsletter", "columns", "service", "showcase", "contact"] as const;
export const SOCIAL_KINDS = ["facebook", "instagram", "youtube", "linkedin", "twitter", "x"] as const;
export const SERVICE_ICONS = ["chat", "phone", "mail", "pin"] as const;
export const CONTACT_KINDS = ["email", "phone", "help"] as const;
export const STORES = ["app-store", "google-play"] as const;

export const SiteFooterContentSchema = z.strictObject({
  variant: z.enum(FOOTER_VARIANTS),
  brand: z.strictObject({ name: text(40), href: text(500).optional(), logoSrc: text(500).optional(), description: text(BODY_CHARS).optional() }),
  columns: z.array(z.strictObject({ title: text(40), links: z.array(LinkSchema).max(MAX_LINKS) })).max(MAX_COLUMNS),
  newsletter: z.strictObject({ title: text(60), body: text(200), placeholder: text(30), buttonLabel: text(20), consentLabel: text(100).optional() }).optional(),
  service: z.array(z.strictObject({ icon: z.enum(SERVICE_ICONS), title: text(40), value: text(80), href: text(500).optional() })).max(MAX_SERVICE).optional(),
  about: z.strictObject({ title: text(40), body: text(BODY_CHARS), readMore: LinkSchema.optional() }).optional(),
  social: z.array(z.strictObject({ kind: z.enum(SOCIAL_KINDS), label: text(30), href: text(500) })).max(MAX_SOCIAL).optional(),
  payments: z.array(text(16)).max(MAX_PAYMENTS).optional(),
  currency: text(20).optional(),
  contact: z.array(z.strictObject({ kind: z.enum(CONTACT_KINDS), label: text(30), value: text(80) })).max(MAX_CONTACT).optional(),
  appPromo: z.strictObject({ title: text(80), body: text(160), image: MediaImageSchema.optional() }).optional(),
  apps: z.array(z.strictObject({ store: z.enum(STORES), href: text(500) })).max(2).optional(),
  showcase: z
    .strictObject({
      heading: text(60),
      body: text(200).optional(),
      items: z.array(z.strictObject({ label: text(40), href: text(500), image: MediaImageSchema })).max(MAX_SHOWCASE),
    })
    .optional(),
  wordmark: text(20).optional(),
  legal: z.strictObject({ copyright: text(200), links: z.array(LinkSchema).max(6) }),
});
