import { describe, expect, it } from "bun:test";
import type { VerificationResult } from "@repo/contracts";
import { MAX_VERIFY_ERROR_BYTES, toVerifyOutcome } from "../src/executor/postgres/verify-task";

const failedBuild = (errors: VerificationResult["errors"]): VerificationResult[] => [{ ok: false, check: "build", errors }];

describe("toVerifyOutcome", () => {
  it("passes when every check passed", () => {
    expect(toVerifyOutcome([{ ok: true, check: "tsc", errors: [] }])).toEqual({ ok: true });
  });

  it("puts the file and line in front of the message", () => {
    const outcome = toVerifyOutcome(failedBuild([{ file: "./src/app/products/page.tsx", line: 12, col: 5, message: "Type error: bad params" }]));
    expect(outcome).toEqual({ ok: false, error: "build failed: ./src/app/products/page.tsx:12:5 Type error: bad params" });
  });

  it("leaves a message without a location unchanged", () => {
    expect(toVerifyOutcome(failedBuild([{ message: "Error: boom" }]))).toEqual({ ok: false, error: "build failed: Error: boom" });
  });

  it("counts the errors it did not show", () => {
    const errors = Array.from({ length: 7 }, (_, index) => ({ message: `Error: ${index}` }));
    const outcome = toVerifyOutcome(failedBuild(errors));
    expect(!outcome.ok && outcome.error.endsWith("(+2 more)")).toBe(true);
  });

  it("holds the byte budget and never splits a character", () => {
    const errors = Array.from({ length: 5 }, () => ({ message: "€".repeat(600) }));
    const outcome = toVerifyOutcome(failedBuild(errors));
    if (outcome.ok) throw new Error("expected a failed outcome");
    expect(Buffer.byteLength(outcome.error, "utf8")).toBeLessThanOrEqual(MAX_VERIFY_ERROR_BYTES);
    expect(outcome.error.endsWith("…(cut)")).toBe(true);
    expect(outcome.error.includes("�")).toBe(false);
  });
});
