import { describe, expect, it } from "bun:test";
import { MAX_RETRY_DIFF_BYTES, renderAttemptDiff } from "../src/worker/attempt-diff";

describe("renderAttemptDiff", () => {
  it("is empty when nothing changed", () => {
    expect(renderAttemptDiff({ stat: "", diff: "", newFiles: [] })).toBe("");
  });

  it("caps the diff, reports how much was cut, and lists new files in order", () => {
    const rendered = renderAttemptDiff({ stat: " src/a.ts | 2 +-", diff: "+x\n".repeat(MAX_RETRY_DIFF_BYTES), newFiles: ["src/z.ts", "src/b.ts"] });
    expect(Buffer.byteLength(rendered, "utf8")).toBeLessThan(MAX_RETRY_DIFF_BYTES + 1_000);
    expect(rendered).toMatch(/\[diff cut: \d+ more bytes not shown\]/);
    expect(rendered.indexOf("src/b.ts")).toBeLessThan(rendered.indexOf("src/z.ts"));
  });
});
