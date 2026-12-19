import { prisma } from "@repo/db";
import { Router } from "express";

const SITE_CACHE_SECONDS = 60;

export const siteContentRouter = Router();

siteContentRouter.get("/site/templates", async (_req, res) => {
  const items = await prisma.siteTemplate.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      tags: true,
      features: true,
      videoUrl: true,
      color: true,
      accent: true,
    },
  });
  res.set("Cache-Control", `public, max-age=${SITE_CACHE_SECONDS}`).json({ items });
});

siteContentRouter.get("/site/showcase", async (_req, res) => {
  const items = await prisma.showcaseItem.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true, copy: true, kind: true, videoUrl: true, sortOrder: true, isPublished: true },
  });
  res.set("Cache-Control", `public, max-age=${SITE_CACHE_SECONDS}`).json({ items });
});
