import { Button } from "@/shared/components/ui/Button";
import { formatClockTime } from "@/shared/lib/formatters";

interface OpsToolbarProps {
  generatedAt: string | undefined;
  isAutoRefresh: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  onToggleAutoRefresh: () => void;
}

export function OpsToolbar({
  generatedAt,
  isAutoRefresh,
  isFetching,
  onRefresh,
  onToggleAutoRefresh,
}: OpsToolbarProps) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Ops</h1>
      <div className="flex items-center gap-2 text-xs text-muted">
        {generatedAt ? <span>Updated {formatClockTime(generatedAt)}</span> : null}
        <Button variant="ghost" size="sm" onClick={onRefresh} disabled={isFetching}>
          Refresh now
        </Button>
        <Button
          variant={isAutoRefresh ? "secondary" : "ghost"}
          size="sm"
          onClick={onToggleAutoRefresh}
          aria-pressed={isAutoRefresh}
        >
          Auto-refresh: {isAutoRefresh ? "on" : "off"}
        </Button>
      </div>
    </div>
  );
}
