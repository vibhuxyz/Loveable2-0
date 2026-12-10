import { describe, expect, it } from "bun:test";
import { poolTimeouts } from "../src/pool-config";

describe("database pool timeouts", () => {
  it("uses bounded defaults so a frozen server fails fast instead of hanging", () => {
    expect(poolTimeouts({})).toEqual({ connectionTimeoutMillis: 10_000, query_timeout: 120_000, idle_in_transaction_session_timeout: 60_000 });
  });

  it("reads overrides and refuses invalid values at boot", () => {
    expect(poolTimeouts({ DB_CONNECT_TIMEOUT_MS: "2000" }).connectionTimeoutMillis).toBe(2_000);
    expect(() => poolTimeouts({ DB_QUERY_TIMEOUT_MS: "-1" })).toThrow("DB_QUERY_TIMEOUT_MS");
  });
});
