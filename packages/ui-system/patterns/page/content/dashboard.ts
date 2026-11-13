import { z } from "zod";
import { BODY_CHARS, HEADING_CHARS, LinkSchema, MediaImageSchema, text } from "./shared";

const MAX_NAV = 10;
const MAX_BLOCKS = 10;
const MAX_TILES = 6;
const MAX_COLUMNS = 8;
const MAX_ROWS = 20;
const MAX_CARDS = 12;
const MAX_SERIES = 12;
const MAX_FACTS = 4;
const MAX_DAYS = 31;
const MAX_GROUPS = 6;
const MAX_BARS = 24;
const MAX_STAT_VALUE = 1_000_000_000;

export const DASHBOARD_VARIANTS = ["sidebar-dark", "topbar-dark", "sidebar-light"] as const;
export const STATUS_TONES = ["neutral", "success", "warning", "danger", "info", "accent"] as const;
export const TILE_TONES = ["default", "accent", "dark", "warm", "success"] as const;
export const BLOCK_AREAS = ["full", "main", "side"] as const;

const ToneSchema = z.enum(STATUS_TONES);
const AreaSchema = z.enum(BLOCK_AREAS).optional();
const StatusSchema = z.strictObject({ label: text(24), tone: ToneSchema });
const CellSchema = z.union([text(120), z.strictObject({ text: text(80), avatarSrc: text(500).optional() })]);

const StatsBlock = z.strictObject({
  kind: z.literal("stats"),
  area: AreaSchema,
  tiles: z
    .array(z.strictObject({ label: text(40), value: text(24), delta: text(12).optional(), trend: z.enum(["up", "down"]).optional(), hint: text(60).optional(), tone: z.enum(TILE_TONES).optional() }))
    .min(1)
    .max(MAX_TILES),
});

const ChipsBlock = z.strictObject({
  kind: z.literal("chips"),
  area: AreaSchema,
  items: z.array(z.strictObject({ label: text(24), tone: ToneSchema.optional(), isActive: z.boolean().optional() })).min(1).max(8),
});

const TableBlock = z.strictObject({
  kind: z.literal("table"),
  area: AreaSchema,
  title: text(60).optional(),
  subtitle: text(100).optional(),
  columns: z.array(z.strictObject({ key: text(30), label: text(30) })).min(1).max(MAX_COLUMNS),
  rows: z.array(z.record(z.string(), CellSchema)).max(MAX_ROWS),
  statusKey: text(30).optional(),
  statusTones: z.record(z.string(), ToneSchema).optional(),
  rowHrefKey: text(30).optional(),
});

const CardsBlock = z.strictObject({
  kind: z.literal("cards"),
  area: AreaSchema,
  columns: z.enum(["2", "3", "4"]).optional(),
  items: z
    .array(
      z.strictObject({
        image: MediaImageSchema.optional(),
        title: text(80),
        subtitle: text(80).optional(),
        status: StatusSchema.optional(),
        facts: z.array(z.strictObject({ label: text(30), value: text(40) })).max(MAX_FACTS),
        action: LinkSchema.optional(),
      }),
    )
    .min(1)
    .max(MAX_CARDS),
});

const ActivityBlock = z.strictObject({
  kind: z.literal("activity"),
  area: AreaSchema,
  title: text(60),
  items: z.array(z.strictObject({ title: text(60), meta: text(40).optional(), body: text(120).optional() })).min(1).max(MAX_ROWS),
});

const FactsBlock = z.strictObject({
  kind: z.literal("facts"),
  area: AreaSchema,
  items: z.array(z.strictObject({ label: text(30), value: text(40) })).min(1).max(MAX_FACTS),
});

const BarsBlock = z.strictObject({
  kind: z.literal("bars"),
  area: AreaSchema,
  title: text(60),
  subtitle: text(100).optional(),
  series: z.array(z.strictObject({ label: text(20), value: z.number().min(0).max(MAX_STAT_VALUE), tone: z.enum(["dark", "accent", "striped"]).optional() })).min(1).max(MAX_SERIES),
});

const BubblesBlock = z.strictObject({
  kind: z.literal("bubbles"),
  area: AreaSchema,
  title: text(60),
  subtitle: text(100).optional(),
  items: z.array(z.strictObject({ label: text(30), value: z.number().min(0).max(100), tone: z.enum(["dark", "accent", "soft"]) })).min(1).max(3),
});

const ScheduleBlock = z.strictObject({
  kind: z.literal("schedule"),
  area: AreaSchema,
  title: text(40),
  days: z.array(z.strictObject({ weekday: text(4), day: text(2) })).min(1).max(MAX_DAYS),
  todayIndex: z.number().int().min(0).max(MAX_DAYS).optional(),
  groups: z.array(z.strictObject({ label: text(30), rows: z.array(z.strictObject({ label: text(20), tone: ToneSchema.optional() })).max(MAX_ROWS) })).min(1).max(MAX_GROUPS),
  bars: z.array(z.strictObject({ row: z.number().int().min(0).max(MAX_ROWS * MAX_GROUPS), start: z.number().int().min(0).max(MAX_DAYS), span: z.number().int().min(1).max(MAX_DAYS), label: text(30), tone: ToneSchema })).max(MAX_BARS),
});

const BannerBlock = z.strictObject({
  kind: z.literal("banner"),
  area: AreaSchema,
  title: text(HEADING_CHARS),
  lines: z.array(text(BODY_CHARS)).max(3),
  stats: z.array(z.strictObject({ label: text(30), value: text(20) })).max(3),
  image: MediaImageSchema.optional(),
});

const PromptBlock = z.strictObject({
  kind: z.literal("prompt"),
  area: AreaSchema,
  heading: text(HEADING_CHARS),
  tabs: z.array(text(24)).min(1).max(4),
  placeholder: text(200),
  actions: z.array(text(24)).max(3),
});

export const DashboardBlockSchema = z.discriminatedUnion("kind", [
  StatsBlock, ChipsBlock, TableBlock, CardsBlock, ActivityBlock, FactsBlock, BarsBlock, BubblesBlock, ScheduleBlock, BannerBlock, PromptBlock,
]);

const NavItemSchema = z.strictObject({
  label: text(30),
  href: text(500),
  isActive: z.boolean().optional(),
  badge: text(8).optional(),
  children: z.array(z.strictObject({ label: text(30), href: text(500), count: text(6).optional() })).max(6).optional(),
});

export const DashboardContentSchema = z.strictObject({
  variant: z.enum(DASHBOARD_VARIANTS),
  brand: z.strictObject({ name: text(30), logoSrc: text(500).optional() }),
  nav: z.array(NavItemSchema).min(1).max(MAX_NAV),
  user: z.strictObject({ name: text(40), avatarSrc: text(500).optional() }),
  search: z.strictObject({ placeholder: text(60) }).optional(),
  header: z.strictObject({
    title: text(HEADING_CHARS),
    subtitle: text(100).optional(),
    status: StatusSchema.optional(),
    breadcrumbs: z.array(text(30)).max(4).optional(),
    actions: z.array(z.strictObject({ label: text(30), href: text(500), kind: z.enum(["primary", "secondary"]) })).max(3),
  }),
  promo: z.strictObject({ badge: text(12).optional(), title: text(60), image: MediaImageSchema.optional() }).optional(),
  blocks: z.array(DashboardBlockSchema).max(MAX_BLOCKS),
});
