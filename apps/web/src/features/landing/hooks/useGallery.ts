import { useQuery } from "@tanstack/react-query";
import { galleryApi } from "../api/galleryApi";

const GALLERY_STALE_MS = 60_000;

export function useGallery() {
  return useQuery({
    queryKey: ["gallery"],
    queryFn: galleryApi.list,
    staleTime: GALLERY_STALE_MS,
  });
}
