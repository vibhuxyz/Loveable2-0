import { ShowcaseItemSchema } from "@repo/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { httpClient } from "@/shared/lib/httpClient";

const SHOWCASE_STALE_MS = 60_000;
const MAX_VIDEOS = 24;
const LOCAL_CLIPS = [
  "pulse-f54b9416",
  "studio-1831efa5",
  "hiring-02c72ea0",
  "build-1f3e8b31",
  "sound-b4751fcc",
  "hiring-alt-9b3ad9a4",
] as const;
const ShowcaseResponse = z.object({ items: z.array(ShowcaseItemSchema) });

function selectVideos({ items }: z.infer<typeof ShowcaseResponse>) {
  const urls = items.flatMap(({ videoUrl }) => videoUrl ? [videoUrl] : []);
  return Array.from(new Set(urls)).slice(0, MAX_VIDEOS);
}

export function useShowcase() {
  const { data = [] } = useQuery({
    queryKey: ["site-showcase"],
    queryFn: ({ signal }) => httpClient.get("/site/showcase", signal).then(body => ShowcaseResponse.parse(body)),
    staleTime: SHOWCASE_STALE_MS,
    select: selectVideos,
  });
  const [position, setPosition] = useState(0);
  const [failedUrl, setFailedUrl] = useState<string>();
  const count = Math.max(LOCAL_CLIPS.length, data.length);
  const index = position % count;
  const clip = `/showcase/${LOCAL_CLIPS[index % LOCAL_CLIPS.length]}`;
  const videoUrl = data[index];
  const source = videoUrl && failedUrl !== videoUrl ? videoUrl : `${clip}.mp4`;

  return {
    source,
    poster: `${clip}.webp`,
    advance: () => setPosition((index + 1) % count),
    fallback: () => setFailedUrl(source),
  };
}
