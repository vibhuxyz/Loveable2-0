import { z } from "zod";

const ConsoleMessageSchema = z.object({
  type: z.literal("aw:console"),
  level: z.enum(["log", "info", "warn", "error", "debug"]),
  text: z.string(),
  at: z.number(),
});

const NetworkMessageSchema = z.object({
  type: z.literal("aw:network"),
  id: z.string(),
  method: z.string(),
  url: z.string(),
  status: z.number(),
  durationMs: z.number(),
  kind: z.enum(["fetch", "xhr"]),
  failed: z.boolean(),
  at: z.number(),
});

const TelemetryMessageSchema = z.discriminatedUnion("type", [ConsoleMessageSchema, NetworkMessageSchema]);

export type ConsoleEntry = Omit<z.infer<typeof ConsoleMessageSchema>, "type"> & { key: string };
export type NetworkEntry = Omit<z.infer<typeof NetworkMessageSchema>, "type"> & { key: string };
export type TelemetryEvent =
  | { kind: "console"; entry: ConsoleEntry }
  | { kind: "network"; entry: NetworkEntry };

export function parseTelemetryMessage(
  event: MessageEvent<unknown>,
  frameWindow: Window | null,
  key: string,
): TelemetryEvent | null {
  if (frameWindow === null || event.source !== frameWindow) return null;
  const parsed = TelemetryMessageSchema.safeParse(event.data);
  if (!parsed.success) return null;
  const { type, ...entry } = parsed.data;
  return type === "aw:console"
    ? { kind: "console", entry: { ...(entry as Omit<ConsoleEntry, "key">), key } }
    : { kind: "network", entry: { ...(entry as Omit<NetworkEntry, "key">), key } };
}
