import { assertSameOrigin, getUserFromRequest } from "@/modules/auth/core";
import { hooks } from "../../extend";
import { authorizeRecord } from "../authorize";
import { ownerIdOf } from "../serialize";
import { loadRecord } from "./load-record";

export async function deleteRecord(request: Request, key: string, id: string): Promise<Response> {
  assertSameOrigin(request);
  const { resource, doc } = await loadRecord(key, id);
  const user = authorizeRecord({ user: await getUserFromRequest(request), key, resource, verb: "delete", ownerId: ownerIdOf(doc.toObject() as Record<string, unknown>, resource) });
  await doc.deleteOne();
  if (user) await hooks.onRecordDeleted?.({ resource: key, id, user });
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
