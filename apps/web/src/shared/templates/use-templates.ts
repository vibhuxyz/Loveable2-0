import { PublicTemplateSchema } from "@repo/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { z } from "zod";
import { httpClient } from "@/shared/lib/httpClient";
import { TEMPLATES, type TemplateItem } from "./data";

const SITE_STALE_MS = 60_000;
const SiteTemplatesResponse = z.object({ items: z.array(PublicTemplateSchema) });

export function useTemplates(): readonly TemplateItem[] {
  const { data } = useQuery({
    queryKey: ["site-templates"],
    queryFn: () => httpClient.get("/site/templates").then((body) => SiteTemplatesResponse.parse(body).items),
    staleTime: SITE_STALE_MS,
  });
  return useMemo(() => {
    if (!data || data.length === 0) return TEMPLATES;
    return data.map((template) => ({
      id: template.slug,
      name: template.name,
      description: template.description,
      tags: template.tags,
      features: template.features,
      previewVideoUrl: template.videoUrl ?? undefined,
      templateId: "nextjs-fullstack" as const,
      color: template.color,
      accent: template.accent,
    }));
  }, [data]);
}
