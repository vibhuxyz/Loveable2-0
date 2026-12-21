import { AUTO_PHOTO_TIMEOUT_MS } from "@repo/contracts";
import { log } from "../../log";
import { fillRemainingStockSlots } from "../fill-stock";
import { pendingPhotos } from "./pending";
import { pendingRequests, PhotoRequest } from "./repo";

const MAX_REQUESTS = 4;
const CHECK_INTERVAL_MS = 2_000;

async function fill(request: PhotoRequest, signal: AbortSignal): Promise<void> {
  const slots = pendingPhotos(request.slots);
  const remainingMs = request.createdAt.getTime() + AUTO_PHOTO_TIMEOUT_MS - Date.now();
  if (!slots.length || signal.aborted || remainingMs <= 0) return;
  const result = await fillRemainingStockSlots({
    assetRequestId: request.id, sessionId: request.sessionId, slots,
    projectId: request.session.projectId, userId: request.session.project.userId,
    signal: AbortSignal.any([signal, AbortSignal.timeout(remainingMs)]),
  });
  if (!result.ok) log.warn("Automatic photo selection incomplete", { requestId: request.id, code: result.code });
}

export function startAutomaticPhotos(): AbortController {
  const controller = new AbortController();
  const { signal } = controller;
  const active = new Set<string>();

  function schedule(row: unknown): void {
    const parsed = PhotoRequest.safeParse(row);
    if (!parsed.success) {
      log.error("Invalid automatic photo request", { fields: parsed.error.issues.map((issue) => issue.path) });
      return;
    }
    const request = parsed.data;
    active.add(request.id);
    void fill(request, signal)
      .catch((error: unknown) => log.error("Photo selection failed", { requestId: request.id, error: String(error) }))
      .finally(() => active.delete(request.id));
  }

  async function check(): Promise<void> {
    if (signal.aborted) return;
    try {
      const capacity = MAX_REQUESTS - active.size;
      if (capacity > 0) (await pendingRequests([...active], capacity)).forEach(schedule);
    } catch (error) {
      log.error("Cannot load automatic photo requests", { error: String(error) });
    }
    if (!signal.aborted) setTimeout(() => void check(), CHECK_INTERVAL_MS).unref();
  }
  void check();
  return controller;
}
