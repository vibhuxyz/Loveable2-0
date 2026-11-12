import type { ResourceConfig } from "./schema";

export interface SerializedRecord {
  readonly id: string;
  readonly [field: string]: unknown;
}

export function serializeRecord(doc: Record<string, unknown>, resource: ResourceConfig): SerializedRecord {
  const output: Record<string, unknown> = { id: String(doc._id) };
  for (const name of Object.keys(resource.fields)) {
    const value = doc[name];
    output[name] = value instanceof Date ? value.toISOString() : value;
  }
  output.createdAt = doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt;
  output.updatedAt = doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt;
  return output as SerializedRecord;
}

export function ownerIdOf(doc: Record<string, unknown>, resource: ResourceConfig): string | undefined {
  const value = resource.ownerField ? doc[resource.ownerField] : undefined;
  return typeof value === "string" ? value : undefined;
}
