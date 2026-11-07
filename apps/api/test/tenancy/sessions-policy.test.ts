import "../../src/env";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Server } from "node:http";
import { buildAuthenticatedApp, call } from "./harness";
import { removeTenancyFixture, seedTenancyFixture, type TenancyFixture } from "./seed";

const NONEXISTENT_PROJECT_ID = "cmw_project_that_does_not_exist";
const EMPTY_LIST = "200:[]";

describe("policy: GET /project/:projectId/sessions", () => {
  let server: Server;
  let baseUrl: string;
  let fixture: TenancyFixture;
  const route = { method: "get", path: "", source: "policy" } as const;

  beforeAll(async () => {
    fixture = await seedTenancyFixture(Date.now());
    server = buildAuthenticatedApp().listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });

  afterAll(async () => {
    server.close();
    await removeTenancyFixture(fixture);
  });

  it("returns the owner's sessions", async () => {
    const result = await call(baseUrl, route, `/project/${fixture.ids.projectId}/sessions`, fixture.tokenA);
    expect(result.startsWith("200:[{")).toBe(true);
    expect(result).toContain(fixture.ids.sessionId);
  });

  it("policy: a non-owner gets an empty list, identical to a nonexistent project, and never the session id", async () => {
    const [foreign, missing] = await Promise.all([
      call(baseUrl, route, `/project/${fixture.ids.projectId}/sessions`, fixture.tokenB),
      call(baseUrl, route, `/project/${NONEXISTENT_PROJECT_ID}/sessions`, fixture.tokenB),
    ]);
    expect(foreign).toBe(EMPTY_LIST);
    expect(missing).toBe(EMPTY_LIST);
    expect(foreign).not.toContain(fixture.ids.sessionId);
  });
});
