import { latestPromptGroup } from "@repo/contracts";
import { prisma } from "@repo/db";

const MAX_PROMPT_ROWS_SCANNED = 100;

export type EditableVersionCheck = { readonly kind: "editable" } | { readonly kind: "not-latest-message" };

export async function checkEditableVersion(sessionId: string, versionOf: number): Promise<EditableVersionCheck> {
  const recentDescending = await prisma.message.findMany({
    where: { sessionId, role: "user", type: "text" },
    orderBy: { seq: "desc" },
    take: MAX_PROMPT_ROWS_SCANNED,
    select: { seq: true, role: true, type: true, data: true },
  });
  const latest = latestPromptGroup([...recentDescending].reverse());
  return latest?.rootSeq === versionOf ? { kind: "editable" } : { kind: "not-latest-message" };
}
