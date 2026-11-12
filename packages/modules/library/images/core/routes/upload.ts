import { assertSameOrigin, getUserFromRequest, handle, HttpError, jsonResponse } from "@/modules/auth/core";
import { authorizeImages } from "../authorize";
import { readBoundedBody } from "../body";
import { MULTIPART_OVERHEAD_BYTES } from "../constants";
import { uploadImage } from "../services";
import { imagesConfig } from "../settings";

export const POST = handle(async (request) => {
  assertSameOrigin(request);
  const user = authorizeImages(await getUserFromRequest(request), "upload");
  const body = await readBoundedBody(request, imagesConfig.upload.maxBytes + MULTIPART_OVERHEAD_BYTES);
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("multipart/form-data")) throw new HttpError(415, "UNSUPPORTED_BODY", "Send the image as multipart form data");
  const form = await new Response(body, { headers: { "content-type": contentType } }).formData();
  const file = form.get("file");
  const slot = form.get("slot");
  if (!(file instanceof File) || typeof slot !== "string") throw new HttpError(400, "INVALID_INPUT", "Send a file and a slot");
  const image = await uploadImage(user, { slot, mimeType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) });
  return jsonResponse({ image }, { status: 201 });
});
