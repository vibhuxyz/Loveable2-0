import { HttpError, assertSameOrigin, getUserFromRequest, jsonResponse, readJson } from "@/modules/auth/core";
import { hooks } from "../../extend";
import { authorizeRecord } from "../authorize";
import { inputSchemaFor } from "../input";
import { modelFor } from "../model";
import { serializeRecord } from "../serialize";
import { resourceOrNotFound } from "../settings";

export async function createRecord(request: Request, key: string): Promise<Response> {
  assertSameOrigin(request);
  const resource = resourceOrNotFound(key);
  const user = await getUserFromRequest(request);
  authorizeRecord({ user, key, resource, verb: "create", ownerId: user?.id });
  if (resource.ownerField && !user) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue");
  const data = await readJson(request, inputSchemaFor(resource, "create"));
  const owner = resource.ownerField && user ? { [resource.ownerField]: user.id } : {};
  const model = await modelFor(key, resource);
  const created = await model.create({ ...data, ...owner });
  if (user) await hooks.onRecordCreated?.({ resource: key, id: String(created._id), user });
  return jsonResponse({ item: serializeRecord(created.toObject() as Record<string, unknown>, resource) }, { status: 201 });
}
