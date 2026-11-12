import { log } from "../log";
import { HttpError } from "./errors";
import { errorResponse } from "./respond";

export type RouteHandler<Context> = (request: Request, context: Context, requestId: string) => Promise<Response>;

export function handle<Context = unknown>(handler: RouteHandler<Context>): (request: Request, context: Context) => Promise<Response> {
  return async (request, context) => {
    const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
    try {
      return await handler(request, context, requestId);
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error, requestId);
      log("error", "unhandled route error", { requestId, path: new URL(request.url).pathname, error: error instanceof Error ? error.message : String(error) });
      return errorResponse(new HttpError(500, "INTERNAL_ERROR", "Something unexpected happened on the server"), requestId);
    }
  };
}
