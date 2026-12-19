import { describe, expect, it } from "bun:test";
import { deploymentName, parsePlatformConfig, pickAlias, platformCredentials } from "../src/vercel";

describe("platform Vercel config", () => {
  it("is off when neither variable is set", () => {
    expect(parsePlatformConfig({})).toBeNull();
    expect(parsePlatformConfig({ VERCEL_PLATFORM_TOKEN: "", VERCEL_PLATFORM_TEAM_ID: "" })).toBeNull();
  });

  it("parses a token and team together", () => {
    expect(parsePlatformConfig({ VERCEL_PLATFORM_TOKEN: "tok", VERCEL_PLATFORM_TEAM_ID: "team_1" })).toEqual({ token: "tok", teamId: "team_1" });
  });

  it("fails at boot when only one of the pair is set", () => {
    expect(() => parsePlatformConfig({ VERCEL_PLATFORM_TOKEN: "tok" })).toThrow();
    expect(() => parsePlatformConfig({ VERCEL_PLATFORM_TEAM_ID: "team_1" })).toThrow();
  });

  it("reports PLATFORM_NOT_CONFIGURED instead of deploying without a token", () => {
    const result = platformCredentials(null);
    expect(result.ok ? "ok" : result.code).toBe("PLATFORM_NOT_CONFIGURED");
  });

  it("uses the team id for platform deploys", () => {
    const result = platformCredentials({ token: "tok", teamId: "team_1" });
    expect(result).toEqual({ ok: true, credentials: { accessToken: "tok", teamId: "team_1" } });
  });
});

describe("moved Vercel helpers keep their behaviour", () => {
  it("derives a collision-free project name", () => {
    expect(deploymentName("My App!", "cmabcdef123456")).toBe("my-app-123456");
    expect(deploymentName("---", "cmabcdef123456")).toBe("app-123456");
  });

  it("picks the shortest non-branch alias", () => {
    expect(pickAlias(["my-app-git-main-x.vercel.app", "my-app-team.vercel.app", "my-app.vercel.app"])).toBe("my-app.vercel.app");
    expect(pickAlias(["a-git-b.vercel.app"])).toBeNull();
  });
});
