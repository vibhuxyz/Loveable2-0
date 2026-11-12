import { z } from "zod";
import { MOTION_SPEEDS } from "../shared/motion";
import { RADII } from "../shared/radius";

export const HERO_ALIGNS = ["start", "center"] as const;
export const HERO_HEIGHTS = ["full", "tall", "medium"] as const;
export const HERO_SCRIMS = ["standard", "strong"] as const;
export const HERO_ENTRANCES = ["rise", "fade", "none"] as const;
export const HERO_IMAGE_MOTIONS = ["zoom", "still"] as const;

const MAX_TITLE_CHARS = 120;
const MAX_SUBTITLE_CHARS = 200;
const MAX_ACTIONS = 3;
const MAX_ACTION_LABEL_CHARS = 40;
const MAX_URL_CHARS = 500;
const MAX_ALT_CHARS = 200;
const MAX_FOCAL_PERCENT = 100;

const ActionSchema = z.strictObject({
  label: z.string().min(1).max(MAX_ACTION_LABEL_CHARS),
  href: z.string().min(1).max(MAX_URL_CHARS),
});

const ImageSchema = z.strictObject({
  src: z.string().min(1).max(MAX_URL_CHARS).optional(),
  alt: z.string().max(MAX_ALT_CHARS),
  focalPoint: z
    .strictObject({
      x: z.number().min(0).max(MAX_FOCAL_PERCENT),
      y: z.number().min(0).max(MAX_FOCAL_PERCENT),
    })
    .optional(),
});

export const HeroCinematicContentSchema = z.strictObject({
  title: z.string().min(1).max(MAX_TITLE_CHARS),
  subtitle: z.string().max(MAX_SUBTITLE_CHARS).optional(),
  image: ImageSchema,
  actions: z.array(ActionSchema).max(MAX_ACTIONS),
});

export const HeroCinematicLayoutSchema = z.strictObject({
  align: z.enum(HERO_ALIGNS),
  height: z.enum(HERO_HEIGHTS),
});

export const HeroCinematicStyleSchema = z.strictObject({
  scrim: z.enum(HERO_SCRIMS),
  radius: z.enum(RADII).optional(),
});

export const HeroCinematicAnimationSchema = z.strictObject({
  entrance: z.enum(HERO_ENTRANCES),
  speed: z.enum(MOTION_SPEEDS).optional(),
  imageMotion: z.enum(HERO_IMAGE_MOTIONS),
});

export const HeroCinematicSettingsSchema = z.strictObject({
  content: HeroCinematicContentSchema,
  layout: HeroCinematicLayoutSchema,
  style: HeroCinematicStyleSchema,
  animation: HeroCinematicAnimationSchema,
});

export type HeroCinematicContent = z.infer<typeof HeroCinematicContentSchema>;
export type HeroCinematicLayout = z.infer<typeof HeroCinematicLayoutSchema>;
export type HeroCinematicStyle = Required<z.infer<typeof HeroCinematicStyleSchema>>;
export type HeroCinematicAnimation = Required<z.infer<typeof HeroCinematicAnimationSchema>>;
export type HeroCinematicSettings = z.infer<typeof HeroCinematicSettingsSchema>;

export const HERO_CINEMATIC_DEFAULTS = {
  layout: { align: "start", height: "full" },
  style: { scrim: "standard", radius: "square" },
  animation: { entrance: "rise", speed: "normal", imageMotion: "zoom" },
} as const satisfies {
  layout: HeroCinematicLayout;
  style: HeroCinematicStyle;
  animation: HeroCinematicAnimation;
};
