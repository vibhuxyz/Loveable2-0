import { describe, expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import { PLAN_HOSTING_LIMITS } from "@repo/contracts";
import { billingPeriodAt, countPageViews, decideHostingAction, isValidDrainSignature, parseDrainBody } from "../src/hosting";

const DAY_ONE_MS = Date.UTC(2026, 11, 1, 10);
const DAY_TWO_MS = Date.UTC(2026, 11, 2, 10);

function request(overrides: { id: string; path?: string; method?: string; status?: number; userAgent?: string; projectId?: string; requestId?: string; environment?: string; at?: number }) {
  const at = overrides.at ?? DAY_ONE_MS;
  return {
    id: overrides.id,
    projectId: overrides.projectId ?? "prj_a",
    timestamp: at,
    source: "static",
    environment: overrides.environment ?? "production",
    requestId: overrides.requestId ?? overrides.id,
    proxy: {
      timestamp: at,
      method: overrides.method ?? "GET",
      path: overrides.path ?? "/",
      statusCode: overrides.status ?? 200,
      userAgent: [overrides.userAgent ?? "Mozilla/5.0"],
    },
  };
}

describe("page view counting", () => {
  it("counts page loads per project per UTC day, sorted", () => {
    const result = countPageViews([
      request({ id: "1", path: "/about?ref=x" }),
      request({ id: "2", path: "/pricing.html" }),
      request({ id: "3", at: DAY_TWO_MS }),
      request({ id: "4", projectId: "prj_b" }),
    ]);
    expect(result.counts).toEqual([
      { vercelProjectId: "prj_a", day: "2026-12-01", pageViews: 2 },
      { vercelProjectId: "prj_a", day: "2026-12-02", pageViews: 1 },
      { vercelProjectId: "prj_b", day: "2026-12-01", pageViews: 1 },
    ]);
  });

  it("skips assets, api calls, bots, errors, previews and non-GET requests, and says why", () => {
    const result = countPageViews([
      request({ id: "a", path: "/assets/app.js" }),
      request({ id: "b", path: "/logo.png" }),
      request({ id: "c", path: "/api/health" }),
      request({ id: "d", userAgent: "Googlebot/2.1" }),
      request({ id: "e", status: 404 }),
      request({ id: "f", environment: "preview" }),
      request({ id: "g", method: "POST" }),
      { id: "h", projectId: "prj_a", timestamp: DAY_ONE_MS, source: "build" },
      { nonsense: true },
    ]);
    expect(result.counts).toEqual([]);
    expect(result.skipped).toEqual({
      "asset-or-api": 3,
      bot: 1,
      "error-status": 1,
      "not-production": 1,
      "not-get": 1,
      "no-request": 1,
      "invalid-entry": 1,
    });
  });

  it("counts one request once even when it logs several lines", () => {
    const result = countPageViews([request({ id: "1", requestId: "req" }), request({ id: "2", requestId: "req" })]);
    expect(result.counts).toEqual([{ vercelProjectId: "prj_a", day: "2026-12-01", pageViews: 1 }]);
    expect(result.skipped).toEqual({ "duplicate-request": 1 });
  });
});

describe("drain body and signature", () => {
  it("accepts a JSON array, a single object, or NDJSON with CRLF", () => {
    expect(parseDrainBody('[{"a":1},{"a":2}]')).toEqual({ ok: true, entries: [{ a: 1 }, { a: 2 }] });
    expect(parseDrainBody('{"a":1}')).toEqual({ ok: true, entries: [{ a: 1 }] });
    expect(parseDrainBody('{"a":1}\r\n{"a":2}\n')).toEqual({ ok: true, entries: [{ a: 1 }, { a: 2 }] });
    expect(parseDrainBody('{"a":1}\nnot json').ok).toBe(false);
  });

  it("accepts only an HMAC-SHA1 of the raw body made with the drain secret", () => {
    const body = Buffer.from('[{"a":1}]');
    const signature = createHmac("sha1", "secret").update(body).digest("hex");
    expect(isValidDrainSignature(body, signature, "secret")).toBe(true);
    expect(isValidDrainSignature(body, signature, "other")).toBe(false);
    expect(isValidDrainSignature(body, undefined, "secret")).toBe(false);
    expect(isValidDrainSignature(body, "short", "secret")).toBe(false);
  });
});

describe("quota enforcement decisions", () => {
  const limit = PLAN_HOSTING_LIMITS.FREE.monthlyPageViewsPerSite;

  it("pauses an active site at its limit and resumes it when back under", () => {
    expect(decideHostingAction({ state: "ACTIVE", pageViews: limit, plan: "FREE" })).toBe("pause");
    expect(decideHostingAction({ state: "ACTIVE", pageViews: limit - 1, plan: "FREE" })).toBe("none");
    expect(decideHostingAction({ state: "PAUSED_QUOTA", pageViews: limit, plan: "FREE" })).toBe("none");
    expect(decideHostingAction({ state: "PAUSED_QUOTA", pageViews: 0, plan: "FREE" })).toBe("resume");
  });

  it("resumes a paused site after an upgrade raises the limit", () => {
    expect(decideHostingAction({ state: "PAUSED_QUOTA", pageViews: limit, plan: "PRO" })).toBe("resume");
  });

  it("uses UTC calendar months as the billing period", () => {
    const period = billingPeriodAt(new Date("2026-12-31T23:59:59Z"));
    expect([period.start.toISOString(), period.end.toISOString()]).toEqual(["2026-12-01T00:00:00.000Z", "2027-01-01T00:00:00.000Z"]);
  });
});
