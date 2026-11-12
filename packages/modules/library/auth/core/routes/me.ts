import { getUserFromRequest } from "../current-user";
import { handle, jsonResponse } from "../http";

export const GET = handle(async (request) => {
  return jsonResponse({ user: await getUserFromRequest(request) });
});
