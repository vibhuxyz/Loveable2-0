import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { BannerBlock, FactsBlock, StatsBlock } from "@/components/patterns/dashboard/types";
import { Media } from "@/components/patterns/shared/media";

const TILE_CLASS = {
  default: "bg-card text-card-foreground",
  accent: "bg-primary text-primary-foreground",
  dark: "bg-foreground text-background",
  warm: "bg-warning/20 text-foreground",
  success: "bg-success text-primary-foreground",
} as const satisfies Record<NonNullable<StatsBlock["tiles"][number]["tone"]>, string>;

export function StatsView({ block }: { block: StatsBlock }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {block.tiles.map((tile) => (
        <li key={tile.label}>
          <Card className={`h-full gap-3 rounded-2xl p-5 ${TILE_CLASS[tile.tone ?? "default"]}`}>
            <p className="font-medium">{tile.label}</p>
            {tile.hint && <p className="-mt-2 text-xs opacity-70">{tile.hint}</p>}
            <p className="flex items-end gap-3">
              <span className="text-4xl font-semibold tracking-tight">{tile.value}</span>
              {tile.delta && (
                <span className={`mb-1 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${tile.trend === "down" ? "bg-destructive/15 text-destructive" : "bg-success/15 text-success"}`}>
                  {tile.trend === "down" ? <ArrowDownRight aria-hidden="true" className="size-3" /> : <ArrowUpRight aria-hidden="true" className="size-3" />}
                  {tile.delta}
                </span>
              )}
            </p>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function FactsView({ block }: { block: FactsBlock }) {
  return (
    <dl className="grid grid-cols-2 gap-3">
      {block.items.map((item) => (
        <div key={item.label} className="rounded-xl bg-muted/60 p-4">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-1 font-semibold text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BannerView({ block }: { block: BannerBlock }) {
  return (
    <Card className="relative min-h-56 flex-row items-center gap-6 overflow-hidden rounded-3xl border-0 bg-primary/10 p-8">
      <div className="relative z-10 max-w-lg">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">{block.title}</h3>
        {block.lines.map((line) => (
          <p key={line} className="mt-2 text-muted-foreground">{line}</p>
        ))}
        <dl className="mt-6 flex gap-8">
          {block.stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="text-lg font-semibold text-foreground">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {block.image && (
        <div className="absolute inset-y-0 right-0 hidden w-2/5 md:block">
          <Media image={block.image} fill />
        </div>
      )}
    </Card>
  );
}
