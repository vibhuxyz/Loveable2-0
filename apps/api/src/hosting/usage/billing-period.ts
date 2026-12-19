export interface BillingPeriod {
  readonly start: Date;
  readonly end: Date;
}

export function billingPeriodAt(now: Date): BillingPeriod {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  return { start: new Date(Date.UTC(year, month, 1)), end: new Date(Date.UTC(year, month + 1, 1)) };
}
