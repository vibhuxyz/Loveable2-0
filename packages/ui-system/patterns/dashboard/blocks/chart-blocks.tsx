import { Card } from "@/components/ui/card";
import type { BarsBlock, BubblesBlock, ScheduleBlock } from "@/components/patterns/dashboard/types";
import { SOLID_TONE_CLASS, STATUS_DOT_CLASS } from "@/components/patterns/dashboard/tones";

const BAR_CLASS = { dark: "bg-foreground", accent: "bg-destructive/70", striped: "bg-accent" } as const;
const BUBBLE_CLASS = { dark: "bg-foreground text-background", accent: "bg-primary text-primary-foreground", soft: "bg-accent text-accent-foreground" } as const;
const MIN_BAR_PERCENT = 8;
const MAX_BUBBLE_REM = 14;
const MIN_BUBBLE_REM = 7;
const PERCENT = 100;

export function BarsView({ block }: { block: BarsBlock }) {
  const max = Math.max(...block.series.map((point) => point.value), 1);
  return (
    <Card className="gap-4 rounded-3xl p-5">
      <header>
        <h3 className="text-lg font-semibold text-foreground">{block.title}</h3>
        {block.subtitle && <p className="text-sm text-muted-foreground">{block.subtitle}</p>}
      </header>
      <ul className="flex h-40 items-end gap-3" role="img" aria-label={block.series.map((point) => `${point.label} ${point.value}`).join(", ")}>
        {block.series.map((point) => (
          <li key={point.label} className="flex h-full flex-1 flex-col justify-end gap-1 text-center text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{point.value}</span>
            <span className={`w-full rounded-t-2xl ${BAR_CLASS[point.tone ?? "dark"]}`} style={{ height: `${Math.max(MIN_BAR_PERCENT, (point.value / max) * PERCENT)}%` }} />
            <span>{point.label}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function BubblesView({ block }: { block: BubblesBlock }) {
  return (
    <Card className="gap-4 rounded-3xl p-5">
      <header>
        <h3 className="text-lg font-semibold text-foreground">{block.title}</h3>
        {block.subtitle && <p className="text-sm text-muted-foreground">{block.subtitle}</p>}
      </header>
      <ul className="flex flex-wrap items-center justify-center gap-3">
        {block.items.map((item) => {
          const size = MIN_BUBBLE_REM + ((MAX_BUBBLE_REM - MIN_BUBBLE_REM) * item.value) / PERCENT;
          return (
            <li key={item.label} className={`flex flex-col items-center justify-center rounded-full ${BUBBLE_CLASS[item.tone]}`} style={{ width: `${size}rem`, height: `${size}rem` }}>
              <span className="text-2xl font-semibold">{item.value}%</span>
              <span className="text-xs opacity-70">{item.label}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const GROUP_ROW_REM = 2.75;
const ROW_REM = 3;
const BAR_OFFSET_REM = 0.375;

function rowTop(block: ScheduleBlock, flatRow: number): number {
  let remaining = flatRow;
  let top = 0;
  for (const group of block.groups) {
    top += GROUP_ROW_REM;
    if (remaining < group.rows.length) return top + remaining * ROW_REM + BAR_OFFSET_REM;
    top += group.rows.length * ROW_REM;
    remaining -= group.rows.length;
  }
  return top;
}

export function ScheduleView({ block }: { block: ScheduleBlock }) {
  const dayCount = block.days.length;
  const rows = block.groups.flatMap((group) => group.rows);
  return (
    <Card className="gap-0 overflow-hidden rounded-3xl p-0">
      <div className="grid grid-cols-5">
        <div className="col-span-1 border-r border-border">
          <p className="px-5 py-5 font-semibold text-foreground">Rooms</p>
          {block.groups.map((group) => (
            <div key={group.label}>
              <p className="bg-muted/60 px-5 py-3 text-sm font-medium text-foreground">{group.label}</p>
              {group.rows.map((row) => (
                <p key={row.label} className="flex h-12 items-center gap-2 border-t border-border px-5 text-sm text-foreground">
                  <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_DOT_CLASS[row.tone ?? "neutral"]}`} />
                  {row.label}
                </p>
              ))}
            </div>
          ))}
        </div>
        <div className="col-span-4 overflow-x-auto">
          <div className="min-w-176">
            <p className="px-5 py-5 font-semibold text-foreground">{block.title}</p>
            <ol className="grid" style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(0, 1fr))` }}>
              {block.days.map((day, index) => (
                <li key={day.weekday + day.day + index} className={`flex flex-col items-center py-2 text-xs ${index === block.todayIndex ? "rounded-lg bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  <span>{day.weekday}</span>
                  <span className="text-sm font-semibold">{day.day}</span>
                </li>
              ))}
            </ol>
            <div className="relative mt-2">
              {block.groups.flatMap((group) => [<div key={group.label} className="h-11 bg-muted/60" />, ...group.rows.map((row) => <div key={group.label + row.label} className="h-12 border-t border-border" />)])}
              {block.bars.map((bar) => (
                <span key={`${bar.row}-${bar.start}-${bar.label}`} className={`absolute flex h-9 items-center truncate rounded-full px-3 text-xs font-medium ${SOLID_TONE_CLASS[bar.tone]}`} style={{ top: `${rowTop(block, bar.row)}rem`, left: `${(bar.start / dayCount) * PERCENT}%`, width: `${(bar.span / dayCount) * PERCENT}%` }}>
                  {bar.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="sr-only">{rows.length} rows</p>
    </Card>
  );
}
