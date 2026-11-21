import { describe, expect, it } from "bun:test";
import { createRunWallet, withAttemptAllowance, type WalletPorts } from "../src/run-wallet";

function portsWith(remainingCredits: number): WalletPorts & { set(value: number): void } {
  let remaining = remainingCredits;
  return {
    async ensureHoldCredits() {
      return remaining;
    },
    async remainingHoldCredits() {
      return remaining;
    },
    set(value) {
      remaining = value;
    },
  };
}

describe("run wallet", () => {
  it("caps an attempt at the task limit when the wallet is rich", async () => {
    const wallet = createRunWallet({ ports: portsWith(5_000_000), taskCapUsd: 2 });
    const allowance = await wallet.openAttempt();
    expect(allowance?.maxCostUsd).toBe(2);
  });

  it("caps an attempt at what is left when the wallet is nearly empty", async () => {
    const wallet = createRunWallet({ ports: portsWith(300_000), taskCapUsd: 2 });
    expect((await wallet.openAttempt())?.maxCostUsd).toBeCloseTo(0.3, 6);
  });

  it("does not hand the same money to two attempts running at once", async () => {
    const wallet = createRunWallet({ ports: portsWith(3_000_000), taskCapUsd: 2 });
    const first = await wallet.openAttempt();
    const second = await wallet.openAttempt();
    const third = await wallet.openAttempt();
    expect(first?.maxCostUsd).toBe(2);
    expect(second?.maxCostUsd).toBeCloseTo(1, 6);
    expect(third).toBeUndefined();
    first?.close();
    expect((await wallet.openAttempt())?.maxCostUsd).toBe(2);
  });

  it("refuses an attempt when under a cent is left", async () => {
    const wallet = createRunWallet({ ports: portsWith(5_000), taskCapUsd: 2 });
    expect(await wallet.openAttempt()).toBeUndefined();
  });

  it("reports the remaining balance in credits, picking up a top-up", async () => {
    const ports = portsWith(40_000);
    const wallet = createRunWallet({ ports, taskCapUsd: 2 });
    expect(await wallet.remainingCredits()).toBe(40_000);
    ports.set(2_000_000);
    expect(await wallet.remainingCredits()).toBe(2_000_000);
  });

  it("returns walletExhausted without running the work when nothing can be paid for", async () => {
    const wallet = createRunWallet({ ports: portsWith(0), taskCapUsd: 2 });
    let ran = false;
    const result = await withAttemptAllowance(wallet, async () => {
      ran = true;
      return { kind: "completed", costCredits: 0 };
    });
    expect(result).toEqual({ kind: "walletExhausted", costCredits: 0 });
    expect(ran).toBe(false);
  });

  it("releases the allowance even when the work throws", async () => {
    const wallet = createRunWallet({ ports: portsWith(2_000_000), taskCapUsd: 2 });
    await expect(withAttemptAllowance(wallet, async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect((await wallet.openAttempt())?.maxCostUsd).toBe(2);
  });
});
