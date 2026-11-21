export interface SessionTotals {
  readonly costCredits: number;
  readonly tokenIn: number;
  readonly tokenOut: number;
}

export function toSessionTotals(session: { costCredits: bigint; tokenIn: number; tokenOut: number }): SessionTotals {
  return { costCredits: Number(session.costCredits), tokenIn: session.tokenIn, tokenOut: session.tokenOut };
}
