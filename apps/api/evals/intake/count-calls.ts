import type { Provider } from "@repo/agent-core";

export interface CountedProvider {
  readonly provider: Provider;
  readonly callCount: () => number;
}

export function countingProvider(inner: Provider): CountedProvider {
  let calls = 0;
  const provider: Provider = {
    model: inner.model,
    stream(messages, tools, options) {
      calls += 1;
      return inner.stream(messages, tools, options);
    },
  };
  return { provider, callCount: () => calls };
}
