import { describe, expect, it } from "bun:test";
import { GATEWAY_PATHS, renderGatewayRouteList, renderIntegrationContract } from "../src";

describe("integration gateway contract", () => {
  it("renders gateway routes with fields and the auth rule", () => {
    const text = renderIntegrationContract("razorpay") ?? "";
    expect(text).toContain("POST /v1/integrations/razorpay/orders body { amountMinor");
    expect(text).toContain("APPWRITE_INTEGRATION_TOKEN");
  });

  it("describes google-oauth as in-app with the env keys the connector provides", () => {
    const text = renderIntegrationContract("google-oauth") ?? "";
    expect(text).toContain("there is no gateway route");
    expect(text).toContain("GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, AUTH_SECRET");
  });

  it("lists every gateway path once and says there is no sign-in route", () => {
    const list = renderGatewayRouteList();
    for (const route of GATEWAY_PATHS) expect(list).toContain(route);
    expect(list).toContain("none for sign-in");
  });
});
