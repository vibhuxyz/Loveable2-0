import { afterAll, describe, expect, it } from "bun:test";
import { grantTopUp, ledgerBalance, parseUsdToCredits, prisma, topUpKey } from "../src";

const createdUserIds: string[] = [];
const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function seedUser(label: string): Promise<{ id: string; email: string }> {
  const email = `topup-${label}-${stamp}@example.com`;
  const user = await prisma.user.create({ data: { email, hashPassword: "x" } });
  createdUserIds.push(user.id);
  return { id: user.id, email };
}

afterAll(async () => {
  await prisma.billingEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
});

describe("parseUsdToCredits", () => {
  it("converts dollars to whole credits without float drift", () => {
    expect(parseUsdToCredits("25")).toEqual({ kind: "ok", credits: 25_000_000 });
    expect(parseUsdToCredits("12.5")).toEqual({ kind: "ok", credits: 12_500_000 });
    expect(parseUsdToCredits("0.29")).toEqual({ kind: "ok", credits: 290_000 });
    expect(parseUsdToCredits("0.000001")).toEqual({ kind: "ok", credits: 1 });
  });

  it.each(["", "abc", "-5", "0", "0.00", "1.1234567", "1e3", "10001"])("rejects %p", (text) => {
    expect(parseUsdToCredits(text).kind).toBe("invalid");
  });
});

describe("grantTopUp", () => {
  it("credits once per payment reference and records who and why", async () => {
    const user = await seedUser("once");
    const reference = `UPI ${stamp}-A`;
    const input = { email: user.email, credits: 25_000_000, reference, operator: "ops" };

    const first = await grantTopUp(input);
    const repeat = await grantTopUp({ ...input, reference: `  upi ${stamp}-a ` });

    expect(first).toEqual({ kind: "granted", userId: user.id, creditsAfter: 25_000_000 });
    expect(repeat).toEqual({ kind: "already_granted", userId: user.id, credits: 25_000_000 });
    expect((await ledgerBalance(user.id)).balanceCredits).toBe(25_000_000);
    const entry = await prisma.billingEntry.findUnique({ where: { idempotencyKey: topUpKey(reference) } });
    expect(entry?.kind).toBe("top_up");
    expect(entry?.note).toBe(`granted by ops: ${reference}`);
  });

  it("does not credit a second user with a reference already used", async () => {
    const [first, second] = [await seedUser("first"), await seedUser("second")];
    const reference = `UPI ${stamp}-B`;
    await grantTopUp({ email: first.email, credits: 1_000_000, reference, operator: "ops" });

    const result = await grantTopUp({ email: second.email, credits: 1_000_000, reference, operator: "ops" });

    expect(result).toEqual({ kind: "already_granted", userId: first.id, credits: 1_000_000 });
    expect((await ledgerBalance(second.id)).balanceCredits).toBe(0);
  });

  it("matches the email case-insensitively and reports unknown users", async () => {
    const user = await seedUser("case");
    const upper = await grantTopUp({ email: user.email.toUpperCase(), credits: 5, reference: `ref-${stamp}-C`, operator: "ops" });
    const missing = await grantTopUp({ email: `nobody-${stamp}@example.com`, credits: 5, reference: `ref-${stamp}-D`, operator: "ops" });

    expect(upper.kind).toBe("granted");
    expect(missing).toEqual({ kind: "user_not_found" });
  });

  it("rejects a blank reference", async () => {
    const user = await seedUser("blank");
    const result = await grantTopUp({ email: user.email, credits: 5, reference: "   ", operator: "ops" });
    expect(result).toEqual({ kind: "rejected", reason: "reference is required" });
  });
});
