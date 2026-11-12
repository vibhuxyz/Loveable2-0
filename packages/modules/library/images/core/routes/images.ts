import { assertSameOrigin, getUserFromRequest, handle, jsonResponse } from "@/modules/auth/core";
import { authorizeImages } from "../authorize";
import { deleteImage, listImages } from "../services";

export const GET = handle(async (request) => {
  authorizeImages(await getUserFromRequest(request), "upload");
  return jsonResponse({ images: await listImages(new URL(request.url).searchParams.get("slot")) });
});

interface ImageContext {
  readonly params: Promise<{ id: string }>;
}

export const DELETE = handle<ImageContext>(async (request, context) => {
  assertSameOrigin(request);
  authorizeImages(await getUserFromRequest(request), "delete");
  await deleteImage((await context.params).id);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});
