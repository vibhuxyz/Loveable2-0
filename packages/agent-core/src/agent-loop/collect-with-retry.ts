import { collectTurn, type CollectedTurn } from "../collect-turn";
import { providerFor, type ProviderId } from "../providers/openai";
import {
  classifyProviderFailure,
  isProviderSwitchFailure,
  isRetryableProviderFailure,
} from "../providers/provider-errors";
import { providerCooldowns } from "../providers/provider-health";
import type { Provider, ToolSpec } from "../providers/types";
import type { AgentEventSink, Message } from "../types";

export const PROVIDER_ATTEMPTS = 5;
export const DEFAULT_PROVIDER_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 15_000;
const JITTER_FLOOR_RATIO = 0.5;

export function retryDelayFor(baseMs: number, attempt: number, random: number): number {
  const ceilingMs = Math.min(baseMs * 2 ** attempt, MAX_RETRY_DELAY_MS);
  return Math.round(ceilingMs * (JITTER_FLOOR_RATIO + (1 - JITTER_FLOOR_RATIO) * random));
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function candidateProviders(providers: readonly Provider[]): readonly Provider[] {
  const available = providers.filter((provider) => !providerCooldowns.isUnavailable(providerFor(provider.model)));
  return available.length > 0 ? available : providers;
}

function hasUntriedProvider(candidates: readonly Provider[], afterIndex: number, skipped: ReadonlySet<ProviderId>): boolean {
  return candidates.slice(afterIndex + 1).some((provider) => !skipped.has(providerFor(provider.model)));
}

export async function collectTurnWithRetry(
  providers: readonly Provider[],
  messages: Message[],
  toolSpecs: ToolSpec[],
  signal: AbortSignal,
  emit: AgentEventSink,
  sessionId: string,
  nextSeq: () => number,
  retryDelayMs: number,
): Promise<{ turn: CollectedTurn; billedModel: string }> {
  const candidates = candidateProviders(providers);
  const skipped = new Set<ProviderId>();
  let lastError: unknown = new Error("No model provider available");
  for (const [providerIndex, active] of candidates.entries()) {
    const providerId = providerFor(active.model);
    if (skipped.has(providerId)) continue;
    const hasLaterProvider = hasUntriedProvider(candidates, providerIndex, skipped);
    for (let attempt = 0; attempt < PROVIDER_ATTEMPTS; attempt += 1) {
      try {
        const turn = await collectTurn(active, messages, toolSpecs, signal, emit, sessionId, nextSeq);
        return { turn, billedModel: active.model };
      } catch (error) {
        lastError = error;
        const kind = classifyProviderFailure(error instanceof Error ? error.message : String(error));
        if (signal.aborted) throw error;
        if (isProviderSwitchFailure(kind)) {
          providerCooldowns.markUnavailable(providerId, kind === "auth" ? "auth" : "credits");
          skipped.add(providerId);
          if (!hasLaterProvider) throw error;
          break;
        }
        if (!isRetryableProviderFailure(kind)) throw error;
        const hasLaterAttempt = attempt < PROVIDER_ATTEMPTS - 1;
        if (!hasLaterAttempt && !hasLaterProvider) throw error;
        if (hasLaterAttempt && retryDelayMs > 0) await sleep(retryDelayFor(retryDelayMs, attempt, Math.random()), signal);
      }
    }
  }
  throw lastError;
}
