import { describe, expect, it } from "bun:test";
import { isTestDatabaseUrl, resolveTestDatabaseUrl } from "../src/test-database";

describe("test database URL", () => {
  it("derives <name>_test from the dev URL and never returns the dev database", () => {
    expect(resolveTestDatabaseUrl({ DATABASE_URL: "postgresql://u:p@localhost:5432/appwright" })).toEqual({ ok: true, url: "postgresql://u:p@localhost:5432/appwright_test", name: "appwright_test" });
    expect(resolveTestDatabaseUrl({ DATABASE_URL: "postgresql://u:p@localhost:5432/appwright_test" })).toMatchObject({ ok: true, name: "appwright_test" });
  });

  it("refuses an explicit test URL whose database is not a _test database", () => {
    expect(resolveTestDatabaseUrl({ TEST_DATABASE_URL: "postgresql://u:p@localhost:5432/appwright" }).ok).toBe(false);
    expect(resolveTestDatabaseUrl({ TEST_DATABASE_URL: "postgresql://u:p@localhost:5432/bad-name_test" }).ok).toBe(false);
    expect(resolveTestDatabaseUrl({}).ok).toBe(false);
  });

  it("recognizes test database URLs", () => {
    expect(isTestDatabaseUrl("postgresql://u:p@localhost:5432/appwright_test")).toBe(true);
    expect(isTestDatabaseUrl("postgresql://u:p@localhost:5432/appwright")).toBe(false);
    expect(isTestDatabaseUrl("not a url")).toBe(false);
  });
});
