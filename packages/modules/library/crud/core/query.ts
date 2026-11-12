import { z } from "zod";
import { HttpError } from "@/modules/auth/core";
import { MAX_LIST_LIMIT, MAX_SEARCH_CHARS } from "./constants";
import type { ResourceConfig } from "./schema";

const CursorSchema = z.strictObject({ t: z.number().int(), i: z.string().regex(/^[a-f0-9]{24}$/) });
const FILTER_PARAM = /^filter\[([A-Za-z0-9]+)\]$/;
const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;

export interface ListQuery {
  readonly limit: number;
  readonly cursor: { readonly t: number; readonly i: string } | undefined;
  readonly search: string | undefined;
  readonly filters: Readonly<Record<string, string>>;
}

export function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(JSON.stringify({ t: createdAt.getTime(), i: id })).toString("base64url");
}

function decodeCursor(raw: string): ListQuery["cursor"] {
  try {
    return CursorSchema.parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
  } catch {
    throw new HttpError(400, "INVALID_CURSOR", "The cursor is not valid");
  }
}

function parseLimit(raw: string | null, fallback: number): number {
  if (raw === null) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > MAX_LIST_LIMIT) {
    throw new HttpError(400, "INVALID_LIMIT", `limit must be a whole number from 1 to ${MAX_LIST_LIMIT}`);
  }
  return value;
}

export function parseListQuery(params: URLSearchParams, resource: ResourceConfig): ListQuery {
  const filters: Record<string, string> = {};
  for (const [key, value] of params) {
    const name = FILTER_PARAM.exec(key)?.[1];
    if (name === undefined) continue;
    if (!resource.filterFields.includes(name)) throw new HttpError(400, "INVALID_FILTER", `"${name}" cannot be used as a filter`);
    filters[name] = value;
  }
  const rawCursor = params.get("cursor");
  const search = params.get("q")?.trim().slice(0, MAX_SEARCH_CHARS);
  return { limit: parseLimit(params.get("limit"), resource.pageSize), cursor: rawCursor ? decodeCursor(rawCursor) : undefined, search: search || undefined, filters };
}

function filterValue(resource: ResourceConfig, name: string, raw: string): string | number | boolean {
  const type = resource.fields[name]?.type;
  if (type === "Int") {
    const value = Number(raw);
    if (!Number.isInteger(value)) throw new HttpError(400, "INVALID_FILTER", `"${name}" must be a whole number`);
    return value;
  }
  if (type === "Boolean") {
    if (raw !== "true" && raw !== "false") throw new HttpError(400, "INVALID_FILTER", `"${name}" must be true or false`);
    return raw === "true";
  }
  return raw;
}

export interface FilterScope {
  readonly ownerField: string | undefined;
  readonly ownerId: string | undefined;
}

export function buildListFilter(resource: ResourceConfig, query: ListQuery, scope: FilterScope): Record<string, unknown> {
  const clauses: Record<string, unknown>[] = [];
  if (scope.ownerField && scope.ownerId) clauses.push({ [scope.ownerField]: scope.ownerId });
  for (const [name, raw] of Object.entries(query.filters)) clauses.push({ [name]: filterValue(resource, name, raw) });
  if (query.search) {
    const pattern = new RegExp(query.search.replace(REGEX_SPECIALS, "\\$&"), "i");
    clauses.push({ $or: resource.searchFields.map((name) => ({ [name]: pattern })) });
  }
  if (query.cursor) {
    const createdAt = new Date(query.cursor.t);
    clauses.push({ $or: [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: query.cursor.i } }] });
  }
  return clauses.length === 0 ? {} : { $and: clauses };
}
