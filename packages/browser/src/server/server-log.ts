const MIN_SECRET_CHARS = 8;
const REDACTED = "[redacted]";

export interface ServerLog {
  tail(): string;
  markReady(): void;
  sinceReady(): string;
}

export function redactSecrets(text: string, secrets: readonly string[]): string {
  const sorted = secrets.filter((secret) => secret.length >= MIN_SECRET_CHARS).sort((left, right) => right.length - left.length);
  return sorted.reduce((redacted, secret) => redacted.split(secret).join(REDACTED), text);
}

export function collectServerLog(
  stream: ReadableStream<Uint8Array>,
  options: { readonly maxChars: number; readonly secrets: readonly string[] },
): ServerLog {
  const decoder = new TextDecoder();
  const state = { text: "", dropped: 0, readyAt: 0 };
  void stream
    .pipeTo(
      new WritableStream({
        write(chunk) {
          const next = `${state.text}${decoder.decode(chunk, { stream: true })}`;
          const overflow = Math.max(0, next.length - options.maxChars);
          state.text = next.slice(overflow);
          state.dropped += overflow;
        },
      }),
    )
    .catch(() => undefined);
  const clean = (text: string, isTrimmed: boolean) => redactSecrets(isTrimmed ? withoutFirstLine(text) : text, options.secrets).trim();
  return {
    tail: () => clean(state.text, state.dropped > 0),
    markReady: () => {
      state.readyAt = state.dropped + state.text.length;
    },
    sinceReady: () => {
      const start = state.readyAt - state.dropped;
      return clean(state.text.slice(Math.max(0, start)), start < 0);
    },
  };
}

function withoutFirstLine(text: string): string {
  const newline = text.indexOf("\n");
  return newline === -1 ? "" : text.slice(newline + 1);
}
