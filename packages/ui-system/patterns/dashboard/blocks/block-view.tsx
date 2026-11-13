import type { BlockArea, DashboardBlock } from "@/components/patterns/dashboard/types";
import { ActivityView, CardsView, ChipsView, PromptView } from "@/components/patterns/dashboard/blocks/card-blocks";
import { BarsView, BubblesView, ScheduleView } from "@/components/patterns/dashboard/blocks/chart-blocks";
import { BannerView, FactsView, StatsView } from "@/components/patterns/dashboard/blocks/stat-blocks";
import { TableView } from "@/components/patterns/dashboard/blocks/table-block";

export const AREA_CLASS = {
  full: "lg:col-span-3",
  main: "lg:col-span-2",
  side: "lg:col-span-1",
} as const satisfies Record<BlockArea, string>;

export function BlockView({ block }: { block: DashboardBlock }) {
  switch (block.kind) {
    case "stats":
      return <StatsView block={block} />;
    case "chips":
      return <ChipsView block={block} />;
    case "table":
      return <TableView block={block} />;
    case "cards":
      return <CardsView block={block} />;
    case "activity":
      return <ActivityView block={block} />;
    case "facts":
      return <FactsView block={block} />;
    case "bars":
      return <BarsView block={block} />;
    case "bubbles":
      return <BubblesView block={block} />;
    case "schedule":
      return <ScheduleView block={block} />;
    case "banner":
      return <BannerView block={block} />;
    case "prompt":
      return <PromptView block={block} />;
    default: {
      const unhandled: never = block;
      throw new Error(`Unhandled dashboard block ${JSON.stringify(unhandled)}`);
    }
  }
}
