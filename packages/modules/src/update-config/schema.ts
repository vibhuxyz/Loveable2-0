import { z } from "zod";
import { MAX_CONFIG_PATH_CHARS } from "./constants";

export const UpdateConfigInputSchema = z.strictObject({
  file: z.string().min(1).max(MAX_CONFIG_PATH_CHARS),
  patch: z.record(z.string(), z.json()),
});
