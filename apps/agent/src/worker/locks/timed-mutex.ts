import { LockTimeoutError } from "./errors";

export class TimedMutex {
  private readonly tails = new Map<string, Promise<void>>();

  constructor(private readonly name: string) {}

  async run<T>(key: string, timeoutMs: number, work: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    let release = (): void => {};
    const done = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => done);
    this.tails.set(key, tail);
    try {
      await this.waitFor(previous, timeoutMs);
      return await work();
    } finally {
      release();
      if (this.tails.get(key) === tail) this.tails.delete(key);
    }
  }

  heldKeys(): string[] {
    return [...this.tails.keys()].sort();
  }

  private async waitFor(previous: Promise<void>, timeoutMs: number): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expired = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new LockTimeoutError(this.name, timeoutMs)), timeoutMs);
    });
    try {
      await Promise.race([previous, expired]);
    } finally {
      clearTimeout(timer);
    }
  }
}
