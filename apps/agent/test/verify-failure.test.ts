import { describe, expect, it } from "bun:test";
import { formatFailures } from "../src/worker/verify-failure";

describe("formatFailures", () => {
  it("lists every failing check, not just the first", () => {
    const text = formatFailures([
      { ok: true, check: "install", errors: [] },
      { ok: false, check: "tsc", errors: [{ file: "src/a.ts", line: 3, col: 1, message: "Type error" }] },
      { ok: false, check: "lint", errors: [{ file: "src/b.ts", line: 9, col: 2, message: "Unused" }] },
    ]);
    expect(text).toContain("[tsc]\nsrc/a.ts:3:1 Type error");
    expect(text).toContain("[lint]\nsrc/b.ts:9:2 Unused");
  });

  it("caps errors per check", () => {
    const errors = Array.from({ length: 25 }, (_, index) => ({ file: "a.ts", line: index, col: 0, message: "bad" }));
    expect(formatFailures([{ ok: false, check: "build", errors }])).toContain("(+5 more build errors)");
  });
});
