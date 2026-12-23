import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { httpClient } from "@/shared/lib/httpClient";

export function useProjectThumbnail(projectId: string, isEnabled: boolean): string | null {
  const { data: blob } = useQuery({
    queryKey: ["project-thumbnail", projectId],
    queryFn: ({ signal }) => httpClient.getBlob(`/v1/projects/${encodeURIComponent(projectId)}/thumbnail`, signal),
    enabled: isEnabled,
    staleTime: 30_000,
  });
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) return;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
      setUrl(null);
    };
  }, [blob]);

  return url;
}
