import { z } from "zod";
import { MOTION_SPEEDS } from "../shared/motion";
import { RADII } from "../shared/radius";

export const ThemeConfigSchema = z.strictObject({
  radius: z.enum(RADII),
  motionSpeed: z.enum(MOTION_SPEEDS),
});

export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;
