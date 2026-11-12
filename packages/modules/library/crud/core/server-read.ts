import { isValidObjectId } from "mongoose";
import { modelFor } from "./model";
import { serializeRecord, type SerializedRecord } from "./serialize";
import { resourceOrNotFound } from "./settings";

export async function readRecordForServer(key: string, id: string): Promise<SerializedRecord | null> {
  const resource = resourceOrNotFound(key);
  if (!isValidObjectId(id)) return null;
  const doc = await (await modelFor(key, resource)).findById(id).lean();
  return doc ? serializeRecord(doc, resource) : null;
}
