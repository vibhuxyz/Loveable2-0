import { useEffect, useRef } from "react";
import type { DevLogLine } from "@repo/contracts";
import { cn } from "@/shared/lib/cn";

const STREAM_CLASS: Record<DevLogLine["stream"], string> = {
  stdout: "text-foreground-secondary",
  stderr: "text-danger",
  system: "text-info",
};

const STICK_THRESHOLD_PX = 48;

export function TerminalView({
  lines,
  isRunning,
  error,
}: {
  lines: readonly DevLogLine[];
  isRunning: boolean;
  error: string | null;
}) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const isPinned = useRef(true);

  useEffect(() => {
    const node = scroller.current;
    if (node && isPinned.current) node.scrollTop = node.scrollHeight;
  }, [lines]);

  const onScroll = () => {
    const node = scroller.current;
    if (node) isPinned.current = node.scrollHeight - node.scrollTop - node.clientHeight < STICK_THRESHOLD_PX;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-border-soft px-4 py-2 text-xs text-muted">
        <span className={cn("size-2 rounded-full", isRunning ? "bg-success" : "bg-muted")} aria-hidden />
        <span>{isRunning ? "Dev server running" : "Dev server not running"}</span>
        <span className="ml-auto">{lines.length} lines</span>
      </div>
      <div
        ref={scroller}
        onScroll={onScroll}
        role="log"
        aria-label="Dev server output"
        className="min-h-0 flex-1 overflow-auto bg-background-deep p-3 font-mono text-xs leading-relaxed"
      >
        {lines.length === 0 && (
          <p className="text-muted">
            {error ?? "No output yet. Open the Preview tab or send a message to start the app."}
          </p>
        )}
        {lines.map((line) => (
          <div key={line.seq} className={cn("break-all whitespace-pre-wrap", STREAM_CLASS[line.stream])}>
            <span className="mr-2 text-muted select-none">{line.at.slice(11, 19)}</span>
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
}
