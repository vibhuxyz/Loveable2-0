import { prisma } from "@repo/db";
import { sessionBrowserReportPath } from "@repo/workspace";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const SECONDARY_SLOT_ID = "slot-probe-1";
export const SECONDARY_SCREENSHOT_FILE = "probe-shot.png";
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface SecondaryIds {
  readonly slotId: string;
  readonly taskId: string;
  readonly attachmentId: string;
  readonly integrationProvider: string;
  readonly screenshotFileName: string;
}

export const PROBE_SLOT = {
  id: SECONDARY_SLOT_ID,
  pageRoute: "/",
  componentName: "Hero",
  purpose: "hero",
  altText: "probe",
  suggestedPrompt: "probe",
  status: "PENDING",
  required: false,
} as const;

export async function seedSecondaryResources(input: { projectId: string; sessionId: string; blueprintId: string }): Promise<SecondaryIds> {
  const [task, attachment, integration] = await Promise.all([
    prisma.task.create({
      data: {
        blueprintId: input.blueprintId, type: "PAGE", title: "probe", dependsOn: [], owns: [], reads: [],
        riskTier: "LOW", capability: "CHEAP", verification: {},
      },
    }),
    prisma.projectAttachment.create({
      data: {
        projectId: input.projectId, sessionId: input.sessionId, name: "probe.png", mimeType: "image/png",
        sizeBytes: PNG_SIGNATURE.length, storageKey: `probe/${input.projectId}/probe.png`, type: "IMAGE", status: "COMPLETED",
      },
    }),
    prisma.projectIntegration.create({ data: { projectId: input.projectId, provider: "razorpay" } }),
  ]);
  const directory = sessionBrowserReportPath(input.projectId, input.sessionId);
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, SECONDARY_SCREENSHOT_FILE), PNG_SIGNATURE);
  return {
    slotId: SECONDARY_SLOT_ID,
    taskId: task.id,
    attachmentId: attachment.id,
    integrationProvider: integration.provider,
    screenshotFileName: SECONDARY_SCREENSHOT_FILE,
  };
}

export function removeSecondaryFiles(projectId: string, sessionId: string): void {
  rmSync(sessionBrowserReportPath(projectId, sessionId), { recursive: true, force: true });
}
