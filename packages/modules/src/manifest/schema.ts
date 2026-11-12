import { z } from "zod";
import {
  ENV_VAR_NAME_PATTERN,
  HOOK_NAME_PATTERN,
  MAX_HOOKS,
  MAX_MODULE_TITLE_CHARS,
  MAX_PROVIDED_ITEMS,
  MAX_PROVIDED_ITEM_CHARS,
  MODULE_IDS,
  SEMVER_PATTERN,
} from "./constants";

function hasUniqueItems(items: readonly string[]): boolean {
  return new Set(items).size === items.length;
}

function uniqueList(item: z.ZodString) {
  return z
    .array(item)
    .max(MAX_PROVIDED_ITEMS)
    .refine(hasUniqueItems, { message: "Items must be unique" });
}

const ProvidedItemSchema = z.string().min(1).max(MAX_PROVIDED_ITEM_CHARS);

export const ModuleIdSchema = z.enum(MODULE_IDS);

export const ModuleProvidesSchema = z.strictObject({
  models: uniqueList(ProvidedItemSchema),
  routes: uniqueList(ProvidedItemSchema),
  components: uniqueList(ProvidedItemSchema),
  envVars: uniqueList(z.string().regex(ENV_VAR_NAME_PATTERN)),
  tests: uniqueList(ProvidedItemSchema),
});

export const ModuleManifestSchema = z
  .strictObject({
    id: ModuleIdSchema,
    version: z.string().regex(SEMVER_PATTERN),
    title: z.string().min(1).max(MAX_MODULE_TITLE_CHARS),
    requires: z
      .array(ModuleIdSchema)
      .max(MODULE_IDS.length)
      .refine(hasUniqueItems, { message: "Items must be unique" }),
    provides: ModuleProvidesSchema,
    hooks: z
      .array(z.string().regex(HOOK_NAME_PATTERN))
      .max(MAX_HOOKS)
      .refine(hasUniqueItems, { message: "Items must be unique" }),
  })
  .refine((manifest) => !manifest.requires.includes(manifest.id), {
    message: "A module cannot require itself",
    path: ["requires"],
  });
