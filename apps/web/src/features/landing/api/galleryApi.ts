import { GalleryResponse } from "@repo/contracts";
import { httpClient } from "@/shared/lib/httpClient";

export const galleryApi = {
  list: (signal?: AbortSignal) => httpClient.get("/gallery", signal).then((body) => GalleryResponse.parse(body).items),
};
