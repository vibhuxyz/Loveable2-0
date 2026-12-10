import { describe, expect, it } from "bun:test";
import { getIntegrationContract } from "../src";

const CTX = { runtime: {} as never };

describe("get_integration_contract", () => {
  it("returns the contract for a known provider", async () => {
    expect(await getIntegrationContract.execute({ provider: "Email" }, CTX)).toContain("POST /v1/integrations/email/send");
  });

  it("refuses unknown providers and lists the known ones", async () => {
    const output = await getIntegrationContract.execute({ provider: "stripe" }, CTX);
    expect(output).toStartWith('Error: there is no integration contract for "stripe"');
    expect(output).toContain("cloudinary, email, google-oauth, mongodb, razorpay");
  });
});
