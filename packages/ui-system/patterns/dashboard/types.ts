import type { MediaImage } from "@/components/patterns/shared/media";
import type { StatusTone } from "@/components/patterns/dashboard/tones";

export type BlockArea = "full" | "main" | "side";

export interface Status {
  label: string;
  tone: StatusTone;
}

export type Cell = string | { text: string; avatarSrc?: string };

export interface StatsBlock {
  kind: "stats";
  area?: BlockArea;
  tiles: readonly { label: string; value: string; delta?: string; trend?: "up" | "down"; hint?: string; tone?: "default" | "accent" | "dark" | "warm" | "success" }[];
}

export interface ChipsBlock {
  kind: "chips";
  area?: BlockArea;
  items: readonly { label: string; tone?: StatusTone; isActive?: boolean }[];
}

export interface TableBlock {
  kind: "table";
  area?: BlockArea;
  title?: string;
  subtitle?: string;
  columns: readonly { key: string; label: string }[];
  rows: readonly Readonly<Record<string, Cell>>[];
  statusKey?: string;
  statusTones?: Readonly<Record<string, StatusTone>>;
  rowHrefKey?: string;
}

export interface CardsBlock {
  kind: "cards";
  area?: BlockArea;
  columns?: "2" | "3" | "4";
  items: readonly { image?: MediaImage; title: string; subtitle?: string; status?: Status; facts: readonly { label: string; value: string }[]; action?: { label: string; href: string } }[];
}

export interface ActivityBlock {
  kind: "activity";
  area?: BlockArea;
  title: string;
  items: readonly { title: string; meta?: string; body?: string }[];
}

export interface FactsBlock {
  kind: "facts";
  area?: BlockArea;
  items: readonly { label: string; value: string }[];
}

export interface BarsBlock {
  kind: "bars";
  area?: BlockArea;
  title: string;
  subtitle?: string;
  series: readonly { label: string; value: number; tone?: "dark" | "accent" | "striped" }[];
}

export interface BubblesBlock {
  kind: "bubbles";
  area?: BlockArea;
  title: string;
  subtitle?: string;
  items: readonly { label: string; value: number; tone: "dark" | "accent" | "soft" }[];
}

export interface ScheduleBlock {
  kind: "schedule";
  area?: BlockArea;
  title: string;
  days: readonly { weekday: string; day: string }[];
  todayIndex?: number;
  groups: readonly { label: string; rows: readonly { label: string; tone?: StatusTone }[] }[];
  bars: readonly { row: number; start: number; span: number; label: string; tone: StatusTone }[];
}

export interface BannerBlock {
  kind: "banner";
  area?: BlockArea;
  title: string;
  lines: readonly string[];
  stats: readonly { label: string; value: string }[];
  image?: MediaImage;
}

export interface PromptBlock {
  kind: "prompt";
  area?: BlockArea;
  heading: string;
  tabs: readonly string[];
  placeholder: string;
  actions: readonly string[];
}

export type DashboardBlock = StatsBlock | ChipsBlock | TableBlock | CardsBlock | ActivityBlock | FactsBlock | BarsBlock | BubblesBlock | ScheduleBlock | BannerBlock | PromptBlock;
