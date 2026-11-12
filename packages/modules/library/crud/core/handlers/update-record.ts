import { HttpError, assertSameOrigin, getUserFromRequest, jsonResponse, readJson } from "@/modules/auth/core";
import { hooks } from "../../extend";
import { authorizeRecord } from "../authorize";
import { inputSchemaFor } from "../input";
import { ownerIdOf, serializeRecord } from "../serialize";
import { loadRecord } from "./load-record";

export async function updateRecord(request: Request, key: string, id: string): Promise<Response> {
  assertSameOrigin(request);
  const { resource, doc } = await loadRecord(key, id);
  const current = doc.toObject() as Record<string, unknown>;
  const user = authorizeRecord({ user: await getUserFromRequest(request), key, resource, verb: "update", ownerId: ownerIdOf(current, resource) });
  const changes = await readJson(request, inputSchemaFor(resource, "update"));
  if (Object.keys(changes).length === 0) throw new HttpError(400, "NOTHING_TO_UPDATE", "Send at least one field to change");
  doc.set(changes);
  await doc.save();
  if (user) await hooks.onRecordUpdated?.({ resource: key, id, user });
  return jsonResponse({ item: serializeRecord(doc.toObject() as Record<string, unknown>, resource) });
}
