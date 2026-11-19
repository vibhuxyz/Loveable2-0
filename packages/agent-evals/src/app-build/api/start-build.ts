import { z } from "zod";
import { DECIDE_FOR_ME_ANSWER, IMAGE_CHOICE_NEED } from "./constants";
import type { ProvisionedProject } from "./provision";

const PlanResponse = z.object({ blueprintId: z.string() });
const JobResponse = z.object({ jobId: z.string() });

export interface StartedBuild {
  readonly blueprintId: string;
  readonly jobId: string;
}

export async function startBuild(project: ProvisionedProject, prompt: string): Promise<StartedBuild> {
  const { client, sessionId } = project;
  const plan = await client.request({
    method: "POST",
    path: `/v1/sessions/${sessionId}/plan-previews`,
    schema: PlanResponse,
    body: { prompt },
  });
  const job = await client.request({
    method: "POST",
    path: "/conversation",
    schema: JobResponse,
    body: { sessionId, prompt, blueprintId: plan.blueprintId, answers: { [IMAGE_CHOICE_NEED]: DECIDE_FOR_ME_ANSWER } },
  });
  return { blueprintId: plan.blueprintId, jobId: job.jobId };
}
