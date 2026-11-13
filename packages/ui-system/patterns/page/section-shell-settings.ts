import { z } from "zod";
import { MOTION_SPEEDS } from "../shared/motion";

export const SHELL_SPACINGS = ["none", "compact", "normal", "spacious"] as const;
export const SHELL_WIDTHS = ["full", "wide", "contained"] as const;
export const SHELL_TONES = ["default", "muted", "inverted", "primary"] as const;
export const SHELL_ENTRANCES = ["none", "fade", "rise"] as const;

export const SectionLayoutSchema = z.strictObject({
  spacing: z.enum(SHELL_SPACINGS),
  width: z.enum(SHELL_WIDTHS),
});

export const SectionStyleSchema = z.strictObject({
  tone: z.enum(SHELL_TONES),
});

export const SectionAnimationSchema = z.strictObject({
  entrance: z.enum(SHELL_ENTRANCES),
  speed: z.enum(MOTION_SPEEDS).optional(),
});

export type SectionLayout = z.infer<typeof SectionLayoutSchema>;
export type SectionStyle = z.infer<typeof SectionStyleSchema>;
export type SectionAnimation = z.infer<typeof SectionAnimationSchema>;
export type ResolvedSectionAnimation = Required<SectionAnimation>;

export const SECTION_SHELL_DEFAULTS = {
  layout: { spacing: "none", width: "full" },
  style: { tone: "default" },
  animation: { entrance: "none" },
} as const satisfies { layout: SectionLayout; style: SectionStyle; animation: SectionAnimation };
