import { z } from "zod";

const MAX_SITE_NAME_CHARS = 80;
const MAX_EJECTED_MODULES = 12;
const MAX_EJECTED_SECTIONS = 40;
const MAX_INSTALLED_MODULES = 12;
const MAX_CORE_FILES = 200;
const MAX_CORE_FILE_PATH_CHARS = 200;
const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const MAX_ID_CHARS = 60;
const ID_PATTERN = /^[a-z][a-z0-9-]*$/;

const IdSchema = z.string().max(MAX_ID_CHARS).regex(ID_PATTERN);

function hasUniqueItems(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

function idList(max: number) {
  return z.array(IdSchema).max(max).refine(hasUniqueItems, { message: "Ids must be unique" });
}

const InstalledModuleSchema = z.strictObject({
  id: IdSchema,
  version: z.string().regex(SEMVER_PATTERN),
  coreChecksum: z.string().regex(SHA256_HEX_PATTERN),
  coreFiles: z.array(z.string().min(1).max(MAX_CORE_FILE_PATH_CHARS)).max(MAX_CORE_FILES),
});

export const AppConfigSchema = z.strictObject({
  siteName: z.string().min(1).max(MAX_SITE_NAME_CHARS),
  modules: z
    .array(InstalledModuleSchema)
    .max(MAX_INSTALLED_MODULES)
    .refine((modules) => hasUniqueItems(modules.map((module) => module.id)), { message: "Module ids must be unique" }),
  ejected: z.strictObject({
    moduleIds: idList(MAX_EJECTED_MODULES),
    sectionIds: idList(MAX_EJECTED_SECTIONS),
  }),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
export type InstalledModule = z.infer<typeof InstalledModuleSchema>;
