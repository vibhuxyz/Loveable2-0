import { z } from "zod";

const MAX_SITE_NAME_CHARS = 80;
const MAX_EJECTED_MODULES = 12;
const MAX_EJECTED_SECTIONS = 40;
const MAX_ID_CHARS = 60;
const ID_PATTERN = /^[a-z][a-z0-9-]*$/;

const IdSchema = z.string().max(MAX_ID_CHARS).regex(ID_PATTERN);

function hasUniqueItems(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

function idList(max: number) {
  return z.array(IdSchema).max(max).refine(hasUniqueItems, { message: "Ids must be unique" });
}

export const AppConfigSchema = z.strictObject({
  siteName: z.string().min(1).max(MAX_SITE_NAME_CHARS),
  ejected: z.strictObject({
    moduleIds: idList(MAX_EJECTED_MODULES),
    sectionIds: idList(MAX_EJECTED_SECTIONS),
  }),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
