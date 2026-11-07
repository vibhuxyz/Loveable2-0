import { z } from "zod";
import { MAX_LABEL_CHARS, MAX_TYPE_CHARS } from "./constants";

const ref = z.string().min(1).max(20).describe("Element reference from browser_read_page, like 3.2");

export const navigateArgs = z.object({ url: z.url().max(2_000) });
export const noArgs = z.object({});
export const screenshotArgs = z.object({ label: z.string().min(1).max(MAX_LABEL_CHARS).default("page") });
export const clickArgs = z.object({ ref });
export const clickCoordinatesArgs = z.object({ x: z.number().int().min(0).max(10_000), y: z.number().int().min(0).max(10_000) });
export const typeArgs = z.object({ text: z.string().max(MAX_TYPE_CHARS) });
export const formInputArgs = z.object({ ref, value: z.string().max(MAX_TYPE_CHARS) });
export const scrollArgs = z.object({
  direction: z.enum(["up", "down", "top", "bottom"]),
  amount: z.number().int().positive().max(5_000).optional(),
});
export const waitForArgs = z
  .object({
    condition: z.enum(["text", "text_gone", "url_contains", "network_idle"]),
    value: z.string().min(1).max(200).optional(),
  })
  .refine((args) => args.condition === "network_idle" || args.value !== undefined, { message: "value is required for this condition" });
export const consoleArgs = z.object({ errorsOnly: z.boolean().default(true) });
export const networkArgs = z.object({ failedOnly: z.boolean().default(true) });
