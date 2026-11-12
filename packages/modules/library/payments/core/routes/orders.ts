import { handle, jsonResponse, requireUser } from "@/modules/auth/core";
import { getOrderFor, listOrdersFor } from "../services";

export const GET = handle(async (request) => jsonResponse({ orders: await listOrdersFor(await requireUser(request)) }));

interface OrderContext {
  readonly params: Promise<{ id: string }>;
}

export const GET_ONE = handle<OrderContext>(async (request, context) => {
  const user = await requireUser(request);
  return jsonResponse({ order: await getOrderFor(user, (await context.params).id) });
});
