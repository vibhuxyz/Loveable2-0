import { useEffect, useRef, useState } from "react";
import { DEV_LOG_LIMITS, type DevLogLine } from "@repo/contracts";
import { logsApi } from "../api/logs-api";

const POLL_MS = 1000;
const IDLE_POLL_MS = 5000;

interface DevLogsState {
  lines: readonly DevLogLine[];
  isRunning: boolean;
  error: string | null;
}

const INITIAL: DevLogsState = { lines: [], isRunning: false, error: null };

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export function useDevLogs(sessionId: string | undefined): DevLogsState & { clear: () => void } {
  const [state, setState] = useState<DevLogsState>(INITIAL);
  const [floor, setFloor] = useState(0);
  const latestSeq = useRef(0);

  useEffect(() => {
    if (!sessionId) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cursor = floor;
    const poll = async () => {
      try {
        const page = await logsApi.getDevLogs(sessionId, cursor, controller.signal);
        cursor = page.nextSeq;
        latestSeq.current = page.nextSeq;
        setState((current) => ({
          lines: [...current.lines, ...page.lines].slice(-DEV_LOG_LIMITS.maxLines),
          isRunning: page.isRunning,
          error: null,
        }));
        const isBacklog = page.lines.length >= DEV_LOG_LIMITS.pageLines;
        timer = setTimeout(poll, isBacklog ? 0 : page.isRunning ? POLL_MS : IDLE_POLL_MS);
      } catch (error) {
        if (isAbortError(error)) return;
        setState((current) => ({ ...current, error: error instanceof Error ? error.message : "Could not load logs" }));
        timer = setTimeout(poll, POLL_MS * 3);
      }
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [sessionId, floor]);

  const clear = () => {
    setState(INITIAL);
    setFloor(latestSeq.current);
  };
  return { ...state, clear };
}
