import { useQuery } from "@tanstack/react-query";
import { galleryApi } from "../api";

const GALLERY_STALE_MS = 60_000;

export function useGallery() {
  return useQuery({
    queryKey: ["gallery"],
    queryFn: ({ signal }) => galleryApi.list(signal),
    staleTime: GALLERY_STALE_MS,
  });
}
