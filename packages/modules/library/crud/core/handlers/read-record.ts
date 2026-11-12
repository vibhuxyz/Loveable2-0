import { getUserFromRequest, jsonResponse } from "@/modules/auth/core";
import { authorizeRecord } from "../authorize";
import { ownerIdOf, serializeRecord } from "../serialize";
import { loadRecord } from "./load-record";

export async function readRecord(request: Request, key: string, id: string): Promise<Response> {
  const { resource, doc } = await loadRecord(key, id);
  const data = doc.toObject() as Record<string, unknown>;
  authorizeRecord({ user: await getUserFromRequest(request), key, resource, verb: "read", ownerId: ownerIdOf(data, resource) });
  return jsonResponse({ item: serializeRecord(data, resource) });
}
