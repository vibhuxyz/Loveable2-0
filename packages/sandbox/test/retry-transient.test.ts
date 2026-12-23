import { describe, expect, it } from "bun:test";
import { retryTransient } from "../src/providers/retry-transient";

function connectionReset(): Error {
  return Object.assign(new Error("socket closed"), { code: "ECONNRESET" });
}

function failingRun(failures: number, error: () => Error) {
  let calls = 0;
  return {
    calls: () => calls,
    run: async () => {
      calls += 1;
      if (calls <= failures) throw error();
      return "booted";
    },
  };
}

const options = { onRetry: () => {}, delayMs: 0 };

describe("retryTransient", () => {
  it("recovers from dropped connections", async () => {
    const boot = failingRun(2, connectionReset);

    await expect(retryTransient(boot.run, options)).resolves.toBe("booted");
    expect(boot.calls()).toBe(3);
  });

  it("recovers from a timed out request", async () => {
    const boot = failingRun(1, () => new DOMException("The operation timed out.", "TimeoutError"));

    await expect(retryTransient(boot.run, options)).resolves.toBe("booted");
  });

  it("gives up after three attempts", async () => {
    const boot = failingRun(5, connectionReset);

    await expect(retryTransient(boot.run, options)).rejects.toThrow("socket closed");
    expect(boot.calls()).toBe(3);
  });

  it("does not retry other errors", async () => {
    const boot = failingRun(1, () => new Error("bad api key"));

    await expect(retryTransient(boot.run, options)).rejects.toThrow("bad api key");
    expect(boot.calls()).toBe(1);
  });
});
