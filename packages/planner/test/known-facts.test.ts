import { describe, expect, it } from "bun:test";
import { groundedKnownNeeds } from "../src";

const PROMPT = "build landing page for my 100x school busines, we run the super 30 bootcamp";

describe("groundedKnownNeeds", () => {
  it("keeps a fact that appears in the request, ignoring case and spacing", () => {
    expect([...groundedKnownNeeds({ "business-name": "100x  School" }, PROMPT)]).toEqual(["business-name"]);
  });

  it("rejects a fact the request never mentions or one that is too short", () => {
    expect(groundedKnownNeeds({ "business-name": "Acme Labs", other: "sc" }, PROMPT).size).toBe(0);
  });
});
