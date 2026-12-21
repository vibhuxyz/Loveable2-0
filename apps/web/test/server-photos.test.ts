import { expect, test } from "bun:test";
import { AssetRequestResponse } from "@repo/contracts";
import { splitAutoImageRequests } from "../src/features/agent/questions/chat-dock/auto-image-requests";

test("server-managed photos never open the picker or cause another search in the browser", () => {
  for (const status of ["PENDING", "GENERATING", "FAILED"]) {
    const request = AssetRequestResponse.parse({
      id: "request", sessionId: "session", blueprintId: "blueprint", status: "PENDING",
      createdAt: "2026-12-21T00:00:00Z",
      slots: [{
        id: "hero", purpose: "hero", componentName: "Hero", pageRoute: "/", status,
        suggestedPrompt: "A watch", altText: "A watch", autoFill: true,
      }],
    });
    for (const ids of [new Set<string>(), new Set(["blueprint"])]) {
      expect(splitAutoImageRequests([request], ids)).toEqual({ auto: [], manual: [] });
    }
  }
});

test("manual requests stay available and legacy browser searches still run", () => {
  const request = AssetRequestResponse.parse({
    id: "request", sessionId: "session", blueprintId: "blueprint", status: "PENDING",
    createdAt: "2026-12-21T00:00:00Z",
    slots: [{
      id: "hero", purpose: "hero", componentName: "Hero", pageRoute: "/", status: "PENDING",
      suggestedPrompt: "A watch", altText: "A watch",
    }],
  });
  expect(splitAutoImageRequests([request], new Set())).toEqual({ auto: [], manual: [request] });
  expect(splitAutoImageRequests([request], new Set(["blueprint"]))).toEqual({ auto: [request], manual: [] });
});
