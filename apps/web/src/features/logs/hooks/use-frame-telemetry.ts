import { useEffect, type RefObject } from "react";
import { parseTelemetryMessage, type TelemetryEvent } from "../lib/telemetry-protocol";
import { useTelemetryStore } from "../store/telemetry-store";

export function useFrameTelemetry(
  frameRef: RefObject<HTMLIFrameElement | null>,
  sessionId: string | undefined,
): void {
  useEffect(() => {
    if (!sessionId) return;
    let queued: TelemetryEvent[] = [];
    let frameHandle = 0;
    let sequence = 0;
    const flush = () => {
      frameHandle = 0;
      const batch = queued;
      queued = [];
      useTelemetryStore.getState().push(sessionId, batch);
    };
    const onMessage = (event: MessageEvent<unknown>) => {
      sequence += 1;
      const parsed = parseTelemetryMessage(event, frameRef.current?.contentWindow ?? null, `${Date.now()}-${sequence}`);
      if (parsed === null) return;
      queued.push(parsed);
      if (frameHandle === 0) frameHandle = requestAnimationFrame(flush);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (frameHandle !== 0) cancelAnimationFrame(frameHandle);
    };
  }, [frameRef, sessionId]);
}
