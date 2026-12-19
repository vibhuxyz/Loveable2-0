import { Prisma, isUniqueViolation, prisma } from "@repo/db";
import type { PageViewCount } from "./drain";

const GENERATED_ID_LENGTH = 25;

export type RecordResult =
  | { kind: "recorded"; rows: number; unknownVercelProjectIds: readonly string[] }
  | { kind: "duplicate-batch" };

async function platformProjectIds(vercelProjectIds: readonly string[]): Promise<Map<string, string>> {
  const rows = await prisma.project.findMany({
    where: { vercelProjectId: { in: [...vercelProjectIds] }, hostingMode: "PLATFORM" },
    select: { id: true, vercelProjectId: true },
  });
  return new Map(rows.flatMap((row) => (row.vercelProjectId ? [[row.vercelProjectId, row.id] as const] : [])));
}

function incrementStatement(rows: readonly { projectId: string; day: string; pageViews: number }[]) {
  const values = rows.map(
    (row) => Prisma.sql`(substr(replace(gen_random_uuid()::text, '-', ''), 1, ${GENERATED_ID_LENGTH}), ${row.projectId}, ${row.day}::date, ${row.pageViews}, now())`,
  );
  return Prisma.sql`
    INSERT INTO "project_usage_daily" ("id", "project_id", "day", "page_views", "updated_at")
    VALUES ${Prisma.join(values)}
    ON CONFLICT ("project_id", "day")
    DO UPDATE SET "page_views" = "project_usage_daily"."page_views" + EXCLUDED."page_views", "updated_at" = now()`;
}

export async function recordPageViews(input: { bodySha256: string; counts: readonly PageViewCount[] }): Promise<RecordResult> {
  const vercelIds = [...new Set(input.counts.map((count) => count.vercelProjectId))].sort();
  const projectIds = await platformProjectIds(vercelIds);
  const rows = input.counts.flatMap((count) => {
    const projectId = projectIds.get(count.vercelProjectId);
    return projectId ? [{ projectId, day: count.day, pageViews: count.pageViews }] : [];
  });
  const unknownVercelProjectIds = vercelIds.filter((id) => !projectIds.has(id));

  try {
    await prisma.$transaction(async (tx) => {
      await tx.usageIngestBatch.create({ data: { bodySha256: input.bodySha256 } });
      if (rows.length > 0) await tx.$executeRaw(incrementStatement(rows));
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { kind: "duplicate-batch" };
    throw error;
  }
  return { kind: "recorded", rows: rows.length, unknownVercelProjectIds };
}
