import { z } from "zod";

const StopMessageData = z.object({ stopReason: z.string().min(1) });

export function stopReasonOf(messageData: unknown): string | undefined {
  const parsed = StopMessageData.safeParse(messageData);
  return parsed.success ? parsed.data.stopReason : undefined;
}

export function latestStopReason(newestFirst: readonly { readonly data: unknown }[]): string | undefined {
  for (const message of newestFirst) {
    const reason = stopReasonOf(message.data);
    if (reason) return reason;
  }
  return undefined;
}
