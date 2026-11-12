import { getUserFromRequest } from "@/modules/auth/core";
import { jsonResponse } from "@/modules/auth/core";
import { authorizeList } from "../authorize";
import { modelFor } from "../model";
import { buildListFilter, encodeCursor, parseListQuery } from "../query";
import { serializeRecord } from "../serialize";
import { resourceOrNotFound } from "../settings";

export async function listRecords(request: Request, key: string): Promise<Response> {
  const resource = resourceOrNotFound(key);
  const user = await getUserFromRequest(request);
  const scope = authorizeList({ user, key, resource });
  const query = parseListQuery(new URL(request.url).searchParams, resource);
  const model = await modelFor(key, resource);
  const filter = buildListFilter(resource, query, { ownerField: resource.ownerField, ownerId: scope.kind === "own" ? scope.ownerId : undefined });
  const found = await model.find(filter).sort({ createdAt: -1, _id: -1 }).limit(query.limit + 1).lean();
  const page = found.slice(0, query.limit);
  const last = page[page.length - 1];
  const hasMore = found.length > query.limit && last !== undefined;
  const nextCursor = hasMore && last.createdAt instanceof Date ? encodeCursor(last.createdAt, String(last._id)) : null;
  return jsonResponse({ items: page.map((doc) => serializeRecord(doc, resource)), nextCursor });
}
