export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export const STATUS_TONE_CLASS = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-success/15 text-success",
  warning: "bg-warning/20 text-warning-foreground",
  danger: "bg-destructive/15 text-destructive",
  info: "bg-primary/10 text-primary",
  accent: "bg-accent text-accent-foreground",
} as const satisfies Record<StatusTone, string>;

export const STATUS_DOT_CLASS = {
  neutral: "bg-muted-foreground",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-destructive",
  info: "bg-primary",
  accent: "bg-accent-foreground",
} as const satisfies Record<StatusTone, string>;

export const SOLID_TONE_CLASS = {
  neutral: "bg-muted text-foreground",
  success: "bg-success text-primary-foreground",
  warning: "bg-warning text-foreground",
  danger: "bg-destructive text-destructive-foreground",
  info: "bg-primary text-primary-foreground",
  accent: "bg-accent text-accent-foreground",
} as const satisfies Record<StatusTone, string>;
