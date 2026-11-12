import { handle } from "@/modules/auth/core";
import { deleteRecord, readRecord, updateRecord } from "../handlers";

interface ItemContext {
  readonly params: Promise<{ resource: string; id: string }>;
}

export const GET = handle<ItemContext>(async (request, context) => {
  const { resource, id } = await context.params;
  return readRecord(request, resource, id);
});

export const PATCH = handle<ItemContext>(async (request, context) => {
  const { resource, id } = await context.params;
  return updateRecord(request, resource, id);
});

export const DELETE = handle<ItemContext>(async (request, context) => {
  const { resource, id } = await context.params;
  return deleteRecord(request, resource, id);
});
