import { z } from "zod";
import { HEADING_CHARS, LinkSchema, MediaImageSchema, text } from "./shared";

const MAX_GALLERY = 8;
const MAX_ADDRESSES = 5;
const MAX_OPTIONS = 3;
const MAX_CHOICES = 8;
const MAX_STEPS = 4;
const MAX_PLANS = 3;
const MAX_MINOR_UNITS = 999_999_999_999;

export const MODAL_VARIANTS = ["upload", "location", "product", "offer"] as const;

const UploadSchema = z.strictObject({
  dropzoneLabel: text(80),
  hint: text(120),
  galleryHeading: text(60),
  gallery: z.array(MediaImageSchema).max(MAX_GALLERY),
  cancelLabel: text(24),
  saveLabel: text(24),
});

const LocationSchema = z.strictObject({
  placeholder: text(30),
  checkLabel: text(20),
  detectLabel: text(30),
  searchLabel: text(30),
  savedHeading: text(40),
  addresses: z.array(z.strictObject({ label: text(30), address: text(160), isSelected: z.boolean().optional() })).max(MAX_ADDRESSES),
  viewAll: LinkSchema.optional(),
});

const ProductSchema = z.strictObject({
  image: MediaImageSchema,
  eyebrow: text(40).optional(),
  description: text(400),
  code: text(24).optional(),
  rating: z.number().int().min(0).max(5).optional(),
  ratingCount: text(24).optional(),
  unitPriceMinor: z.number().int().min(1).max(MAX_MINOR_UNITS),
  currency: z.string().regex(/^[A-Z]{3}$/),
  unitLabel: text(24).optional(),
  options: z.array(z.strictObject({ label: text(30), choices: z.array(text(40)).min(1).max(MAX_CHOICES) })).max(MAX_OPTIONS),
  addLabel: text(24),
  buyLabel: text(24),
});

const OfferSchema = z.strictObject({
  panelTitle: text(40),
  steps: z.array(z.strictObject({ title: text(80), body: text(160) })).min(1).max(MAX_STEPS),
  plans: z.array(z.strictObject({ badge: text(24).optional(), name: text(40), price: text(40) })).min(1).max(MAX_PLANS),
  ctaLabel: text(40),
});

export const ModalContentSchema = z
  .strictObject({
    variant: z.enum(MODAL_VARIANTS),
    trigger: z.strictObject({ label: text(40) }),
    title: text(HEADING_CHARS),
    description: text(200).optional(),
    upload: UploadSchema.optional(),
    location: LocationSchema.optional(),
    product: ProductSchema.optional(),
    offer: OfferSchema.optional(),
  })
  .superRefine((modal, context) => {
    if (modal[modal.variant] === undefined) {
      context.addIssue({ code: "custom", message: `The ${modal.variant} variant needs its "${modal.variant}" settings`, path: [modal.variant] });
    }
  });
