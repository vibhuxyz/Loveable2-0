import { z } from "zod";
import type { ApiClient } from "../api";
import { PENDING_SLOT_STATUSES } from "./constants";

const AssetRequests = z.array(z.object({ id: z.string(), slots: z.array(z.object({ status: z.string() })) }));

export async function clearPendingImageGates(client: ApiClient, sessionId: string): Promise<number> {
  const requests = await client.request({ method: "GET", path: `/asset-requests/${sessionId}`, schema: AssetRequests });
  const pending = requests.filter((request) => request.slots.some((slot) => PENDING_SLOT_STATUSES.includes(slot.status)));
  await Promise.all(
    pending.map((request) => client.request({ method: "POST", path: `/asset-requests/${request.id}/stock`, schema: z.unknown(), body: {} })),
  );
  return pending.length;
}
