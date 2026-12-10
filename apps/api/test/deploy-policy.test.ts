import { describe, expect, it } from "bun:test";
import { decideDeploy, DeployBodySchema } from "../src/deploy";

const HEAD = "a".repeat(40);
const VERIFIED = "b".repeat(40);
const body = (raw: unknown) => DeployBodySchema.parse(raw);

describe("decideDeploy", () => {
  it("deploys a verified head without asking", () => {
    expect(decideDeploy(body({}), { headSha: HEAD, headVerdict: "verified", lastVerifiedSha: HEAD })).toEqual({ kind: "deploy", sha: HEAD });
  });

  it("never deploys a failed or blocked head, even when acknowledged", () => {
    for (const headVerdict of ["failed", "blocked"] as const) {
      for (const acknowledgeUnchecked of [false, true]) {
        const decision = decideDeploy(body({ acknowledgeUnchecked }), { headSha: HEAD, headVerdict, lastVerifiedSha: VERIFIED });
        expect(decision).toMatchObject({ kind: "refuse", code: "NOT_VERIFIED", lastVerifiedSha: VERIFIED });
      }
    }
  });

  it("asks before deploying an unchecked or unknown head, and audits the acknowledged deploy", () => {
    for (const headVerdict of ["unchecked", "unknown", "legacy"] as const) {
      expect(decideDeploy(body({}), { headSha: HEAD, headVerdict, lastVerifiedSha: null })).toMatchObject({ kind: "refuse", code: "UNCHECKED_NEEDS_ACKNOWLEDGEMENT" });
      const acknowledged = decideDeploy(body({ acknowledgeUnchecked: true }), { headSha: HEAD, headVerdict, lastVerifiedSha: null });
      expect(acknowledged).toMatchObject({ kind: "deploy", sha: HEAD, audit: { verdict: headVerdict === "unchecked" ? "unchecked" : "unknown" } });
    }
  });

  it("deploys the last verified commit on request, or explains that none exists", () => {
    expect(decideDeploy(body({ target: "last-verified" }), { headSha: HEAD, headVerdict: "failed", lastVerifiedSha: VERIFIED })).toEqual({ kind: "deploy", sha: VERIFIED });
    expect(decideDeploy(body({ target: "last-verified" }), { headSha: HEAD, headVerdict: "failed", lastVerifiedSha: null })).toMatchObject({ code: "NO_VERIFIED_REVISION" });
  });

  it("rejects unknown body fields' values", () => {
    expect(DeployBodySchema.safeParse({ target: "anything" }).success).toBe(false);
  });
});
