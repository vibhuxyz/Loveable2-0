import { z } from "zod";
import { DEFAULT_STRING_MAX_LENGTH } from "./constants";
import type { FieldConfig, ResourceConfig } from "./schema";

function schemaFor(field: FieldConfig): z.ZodType {
  switch (field.type) {
    case "String": {
      if (field.options) return z.enum(field.options as [string, ...string[]]);
      return z.string().max(field.maxLength ?? DEFAULT_STRING_MAX_LENGTH);
    }
    case "Int": {
      const base = z.number().int();
      const withMin = field.min !== undefined ? base.min(field.min) : base;
      return field.max !== undefined ? withMin.max(field.max) : withMin;
    }
    case "Boolean":
      return z.boolean();
    case "DateTime":
      return z.iso.datetime({ offset: true }).transform((value) => new Date(value));
    default: {
      const unhandled: never = field.type;
      throw new Error(`Unhandled field type ${String(unhandled)}`);
    }
  }
}

export function inputSchemaFor(resource: ResourceConfig, mode: "create" | "update"): z.ZodType<Record<string, unknown>> {
  const shape = Object.fromEntries(
    Object.entries(resource.fields).map(([name, field]) => {
      const base = schemaFor(field);
      const isOptional = mode === "update" || !field.required || field.type === "Boolean";
      return [name, isOptional ? base.optional() : base];
    }),
  );
  return z.strictObject(shape) as unknown as z.ZodType<Record<string, unknown>>;
}
