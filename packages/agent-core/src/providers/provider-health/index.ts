import { AUTH_COOLDOWN_MS, CREDITS_COOLDOWN_MS } from "./constants";
import { createProviderCooldowns } from "./cooldowns";

export { createProviderCooldowns, type CooldownReason, type ProviderCooldowns } from "./cooldowns";

export const providerCooldowns = createProviderCooldowns({
  now: () => Date.now(),
  durationMsByReason: { credits: CREDITS_COOLDOWN_MS, auth: AUTH_COOLDOWN_MS },
});
