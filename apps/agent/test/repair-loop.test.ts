import { describe, expect, it } from "bun:test";
import type { Tool } from "@repo/agent-core";
import { NoDiagnosticArgsSchema } from "@repo/contracts";
import {
  EvidenceLog,
  REPRODUCE_FIRST_MESSAGE,
  classifyFailure,
  findingFingerprint,
  isStalled,
  normalizeDynamic,
  requireEvidenceFirst,
  strategyFor,
} from "../src/worker/repair-loop";

function fakeTool(name: string, output: string): Tool {
  return { name, description: name, args: NoDiagnosticArgsSchema, executionMode: "sequential", execute: async () => output };
}

const CTX = { runtime: {} as never };

describe("normalizeDynamic", () => {
  it("collapses timestamps, ids, ports, durations, temp paths and chunk names", () => {
    const one = normalizeDynamic("2026-12-10T10:01:02.123Z GET http://127.0.0.1:41234/api/todos/65f1a2b3c4d5e6f7a8b9c0d1 took 12ms requestId=abc-1 /tmp/x1/y.log app-3f9a1c2d.js 0d8f3c1e-1111-4a4a-9b9b-123456789abc");
    const two = normalizeDynamic("2026-12-11T08:00:00Z GET http://127.0.0.1:50000/api/todos/75f1a2b3c4d5e6f7a8b9c0d2 took 340ms requestId=zz-9 /tmp/q/z.log app-77aa11bb.js 9d8f3c1e-2222-4a4a-9b9b-123456789abc");
    expect(one).toBe(two);
    expect(one).toContain("<object-id>");
    expect(one).toContain("127.0.0.1:<port>");
  });

  it("keeps the stable part of a message", () => {
    expect(normalizeDynamic("TypeError: Cannot read properties of undefined (reading 'map')")).toBe("TypeError: Cannot read properties of undefined (reading 'map')");
  });
});

describe("classifyFailure", () => {
  it("separates provisioning, infrastructure and provider failures from app bugs", () => {
    expect(classifyFailure(["MONGODB_URI is not set"]).kind).toBe("provisioning");
    expect(classifyFailure(["Error: listen EADDRINUSE :::3000"]).kind).toBe("infrastructure");
    expect(classifyFailure(["insufficient_credits for this request"]).kind).toBe("provider");
    expect(classifyFailure(["Request returned 500: /api/todos", "TypeError: x is undefined"]).kind).toBe("application");
  });
});

describe("progress", () => {
  it("treats the same failure with different timestamps as the same fingerprint", () => {
    expect(findingFingerprint(["500 at 10:00:01"])).toBe(findingFingerprint(["500 at 11:22:33"]));
  });

  it("stalls only when failure and evidence repeat and the ladder is used up", () => {
    const signals = { fingerprint: "f", evidenceDigest: "e" };
    expect(isStalled(signals, signals, 2)).toBe(false);
    expect(isStalled({ fingerprint: "f", evidenceDigest: "other" }, signals, 3)).toBe(false);
    expect(isStalled(signals, signals, 3)).toBe(true);
    expect(isStalled(undefined, signals, 3)).toBe(false);
  });

  it("climbs the strategy ladder and stays on the last rung", () => {
    expect([1, 2, 3, 4].map(strategyFor)).toEqual(["targeted", "alternative", "widen", "widen"]);
  });
});

describe("requireEvidenceFirst", () => {
  it("refuses edits until an evidence tool has run, then records the evidence", async () => {
    const log = new EvidenceLog();
    const [http, edit] = requireEvidenceFirst([fakeTool("app_http_request", "500"), fakeTool("edit_file", "edited")], log, { isRequired: true });
    expect(await edit?.execute({}, CTX)).toBe(REPRODUCE_FIRST_MESSAGE);
    expect(await http?.execute({}, CTX)).toBe("500");
    expect(await edit?.execute({}, CTX)).toBe("edited");
    expect(log.hasEvidence()).toBe(true);
  });

  it("does not gate edits when reproduction is not required", async () => {
    const [edit] = requireEvidenceFirst([fakeTool("write_file", "ok")], new EvidenceLog(), { isRequired: false });
    expect(await edit?.execute({}, CTX)).toBe("ok");
  });
});
