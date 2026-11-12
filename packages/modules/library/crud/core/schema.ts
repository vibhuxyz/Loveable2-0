import { z } from "zod";

export const FIELD_TYPES = ["String", "Int", "Boolean", "DateTime"] as const;
export const VERBS = ["list", "read", "create", "update", "delete"] as const;

const RESOURCE_KEY_PATTERN = /^[a-z][a-z0-9-]{0,39}$/;
const FIELD_NAME_PATTERN = /^[a-z][A-Za-z0-9]{0,39}$/;
const ACCESS_ENTRY_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/;
const RESERVED_FIELDS: readonly string[] = ["id", "_id", "createdAt", "updatedAt", "__v"];
const MAX_RESOURCES = 20;
const MAX_FIELDS = 30;
const MAX_STRING_LENGTH = 5000;
const MAX_OPTIONS = 30;
const MAX_PAGE_SIZE = 100;
const MAX_COLUMNS = 10;
const MAX_SEARCH_FIELDS = 5;
const MAX_FILTER_FIELDS = 5;

const FieldNameSchema = z.string().regex(FIELD_NAME_PATTERN);
const AccessEntriesSchema = z.array(z.string().regex(ACCESS_ENTRY_PATTERN)).min(1).max(20);

export const FieldSchema = z
  .strictObject({
    type: z.enum(FIELD_TYPES),
    label: z.string().min(1).max(60),
    required: z.boolean(),
    maxLength: z.number().int().min(1).max(MAX_STRING_LENGTH).optional(),
    min: z.number().int().optional(),
    max: z.number().int().optional(),
    options: z.array(z.string().min(1).max(60)).min(1).max(MAX_OPTIONS).optional(),
  })
  .superRefine((field, context) => {
    const isString = field.type === "String";
    const isInt = field.type === "Int";
    if (!isString && field.maxLength !== undefined) context.addIssue({ code: "custom", message: "maxLength applies to String fields only", path: ["maxLength"] });
    if (!isString && field.options !== undefined) context.addIssue({ code: "custom", message: "options apply to String fields only", path: ["options"] });
    if (!isInt && (field.min !== undefined || field.max !== undefined)) context.addIssue({ code: "custom", message: "min and max apply to Int fields only", path: ["min"] });
    if (field.min !== undefined && field.max !== undefined && field.min > field.max) context.addIssue({ code: "custom", message: "min must not exceed max", path: ["min"] });
  });

export const AccessSchema = z.strictObject({
  list: AccessEntriesSchema,
  read: AccessEntriesSchema,
  create: AccessEntriesSchema,
  update: AccessEntriesSchema,
  delete: AccessEntriesSchema,
});

const ResourceBaseSchema = z.strictObject({
  label: z.string().min(1).max(60),
  singularLabel: z.string().min(1).max(60).optional(),
  fields: z.record(FieldNameSchema, FieldSchema),
  access: AccessSchema,
  ownerField: FieldNameSchema.optional(),
  listFields: z.array(FieldNameSchema).min(1).max(MAX_COLUMNS),
  searchFields: z.array(FieldNameSchema).max(MAX_SEARCH_FIELDS),
  filterFields: z.array(FieldNameSchema).max(MAX_FILTER_FIELDS),
  pageSize: z.number().int().min(1).max(MAX_PAGE_SIZE),
});

export const ResourceSchema = ResourceBaseSchema.superRefine((resource, context) => {
  const names = Object.keys(resource.fields);
  if (names.length === 0 || names.length > MAX_FIELDS) context.addIssue({ code: "custom", message: `A resource has 1 to ${MAX_FIELDS} fields`, path: ["fields"] });
  for (const name of names) {
    if (RESERVED_FIELDS.includes(name)) context.addIssue({ code: "custom", message: `"${name}" is reserved`, path: ["fields", name] });
  }
  if (resource.ownerField !== undefined && names.includes(resource.ownerField)) {
    context.addIssue({ code: "custom", message: "ownerField must not also be a field", path: ["ownerField"] });
  }
  const references: ReadonlyArray<readonly [string, readonly string[]]> = [
    ["listFields", resource.listFields],
    ["searchFields", resource.searchFields],
    ["filterFields", resource.filterFields],
  ];
  for (const [key, list] of references) {
    list.forEach((name, index) => {
      if (!names.includes(name)) context.addIssue({ code: "custom", message: `"${name}" is not a field of this resource`, path: [key, index] });
    });
  }
  resource.searchFields.forEach((name, index) => {
    if (resource.fields[name]?.type !== "String") context.addIssue({ code: "custom", message: "Only String fields can be searched", path: ["searchFields", index] });
  });
  const usesOwner = Object.values(resource.access).some((entries) => entries.includes("owner"));
  if (usesOwner && resource.ownerField === undefined) {
    context.addIssue({ code: "custom", message: 'Access rules use "owner", so ownerField is required', path: ["ownerField"] });
  }
});

export const CrudConfigSchema = z.strictObject({
  resources: z
    .record(z.string().regex(RESOURCE_KEY_PATTERN), ResourceSchema)
    .refine((resources) => Object.keys(resources).length <= MAX_RESOURCES, { message: `At most ${MAX_RESOURCES} resources` }),
});

export type FieldConfig = z.infer<typeof FieldSchema>;
export type ResourceConfig = z.infer<typeof ResourceSchema>;
export type CrudConfig = z.infer<typeof CrudConfigSchema>;
export type Verb = (typeof VERBS)[number];
