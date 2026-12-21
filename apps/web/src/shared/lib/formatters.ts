import { creditsToUsd } from "@repo/contracts";

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const clockFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const usdFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const usdPreciseFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

export function formatDateTime(isoTimestamp: string): string {
  return dateTimeFormatter.format(new Date(isoTimestamp));
}

export function formatClockTime(isoTimestamp: string): string {
  return clockFormatter.format(new Date(isoTimestamp));
}

export function formatUsd(amount: number): string {
  return usdFormatter.format(amount);
}

export function formatCredits(credits: number): string {
  return usdFormatter.format(creditsToUsd(credits));
}

export function formatCreditsPrecise(credits: number): string {
  return usdPreciseFormatter.format(creditsToUsd(credits));
}

export function formatMs(ms: number | null | undefined): string {
  if (ms == null) return "—";
  return `${Math.round(ms)}`;
}

const planCurrency = {
  USD: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }),
  INR: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }),
};

export function formatPlanAmount(amount: string, currency: keyof typeof planCurrency) {
  return planCurrency[currency].format(BigInt(amount));
}

export const planCount = new Intl.NumberFormat("en-US");
export const rateDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
