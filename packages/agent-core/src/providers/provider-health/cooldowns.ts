import type { ProviderId } from "../openai";

export type CooldownReason = "credits" | "auth";

export interface ProviderCooldowns {
  markUnavailable(provider: ProviderId, reason: CooldownReason): void;
  isUnavailable(provider: ProviderId): boolean;
  clear(): void;
}

export function createProviderCooldowns(options: {
  now: () => number;
  durationMsByReason: Readonly<Record<CooldownReason, number>>;
}): ProviderCooldowns {
  const { now, durationMsByReason } = options;
  const untilMsByProvider = new Map<ProviderId, number>();
  return {
    markUnavailable(provider, reason) {
      untilMsByProvider.set(provider, now() + durationMsByReason[reason]);
    },
    isUnavailable(provider) {
      const untilMs = untilMsByProvider.get(provider);
      if (untilMs === undefined) return false;
      if (now() < untilMs) return true;
      untilMsByProvider.delete(provider);
      return false;
    },
    clear() {
      untilMsByProvider.clear();
    },
  };
}
