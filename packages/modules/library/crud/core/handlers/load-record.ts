import { isValidObjectId, type HydratedDocument, type Model } from "mongoose";
import { HttpError } from "@/modules/auth/core";
import { modelFor } from "../model";
import { resourceOrNotFound } from "../settings";
import type { ResourceConfig } from "../schema";

export type RecordShape = Record<string, unknown>;

export interface LoadedRecord {
  readonly resource: ResourceConfig;
  readonly model: Model<RecordShape>;
  readonly doc: HydratedDocument<RecordShape>;
}

export async function loadRecord(key: string, id: string): Promise<LoadedRecord> {
  const resource = resourceOrNotFound(key);
  const model = await modelFor(key, resource);
  const doc = isValidObjectId(id) ? await model.findById(id) : null;
  if (!doc) throw new HttpError(404, "RECORD_NOT_FOUND", "This record does not exist");
  return { resource, model, doc };
}
