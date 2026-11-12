import { createHash } from "node:crypto";
import { Schema, model, models, type Model, type SchemaDefinition } from "mongoose";
import { connectDb } from "@/lib/mongoose";
import { DEFAULT_STRING_MAX_LENGTH, MODEL_HASH_CHARS } from "./constants";
import type { FieldConfig, ResourceConfig } from "./schema";

type RecordShape = Record<string, unknown>;

function definitionFor(field: FieldConfig): SchemaDefinition[string] {
  switch (field.type) {
    case "String":
      return { type: String, required: field.required, maxlength: field.maxLength ?? DEFAULT_STRING_MAX_LENGTH, ...(field.options ? { enum: field.options } : {}) };
    case "Int":
      return { type: Number, required: field.required, validate: Number.isInteger, ...(field.min !== undefined ? { min: field.min } : {}), ...(field.max !== undefined ? { max: field.max } : {}) };
    case "Boolean":
      return { type: Boolean, required: false, default: false };
    case "DateTime":
      return { type: Date, required: field.required };
    default: {
      const unhandled: never = field.type;
      throw new Error(`Unhandled field type ${String(unhandled)}`);
    }
  }
}

function modelName(key: string, resource: ResourceConfig): string {
  const fingerprint = createHash("sha1").update(JSON.stringify([resource.fields, resource.ownerField])).digest("hex").slice(0, MODEL_HASH_CHARS);
  return `Crud_${key.replaceAll("-", "_")}_${fingerprint}`;
}

export async function modelFor(key: string, resource: ResourceConfig): Promise<Model<RecordShape>> {
  await connectDb();
  const name = modelName(key, resource);
  const existing = models[name] as Model<RecordShape> | undefined;
  if (existing) return existing;
  const definition: SchemaDefinition = Object.fromEntries(Object.entries(resource.fields).map(([field, config]) => [field, definitionFor(config)]));
  if (resource.ownerField) definition[resource.ownerField] = { type: String, required: true, index: true };
  const schema = new Schema<RecordShape>(definition, { timestamps: true, collection: key.replaceAll("-", "_") });
  schema.index({ createdAt: -1, _id: -1 });
  return model<RecordShape>(name, schema);
}
