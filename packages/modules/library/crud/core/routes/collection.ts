import { handle } from "@/modules/auth/core";
import { createRecord, listRecords } from "../handlers";

interface CollectionContext {
  readonly params: Promise<{ resource: string }>;
}

export const GET = handle<CollectionContext>(async (request, context) => listRecords(request, (await context.params).resource));
export const POST = handle<CollectionContext>(async (request, context) => createRecord(request, (await context.params).resource));
