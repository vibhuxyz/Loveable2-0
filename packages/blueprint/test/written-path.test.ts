import { describe, expect, test } from "bun:test";
import { writtenPathFromToolCall } from "../src/written-path";

describe("writtenPathFromToolCall", () => {
  test("reads the path argument of the file tools and the file argument of update_config", () => {
    expect(writtenPathFromToolCall("write_file", { path: "src/a.ts" })).toBe("src/a.ts");
    expect(writtenPathFromToolCall("edit_file", { path: "src/b.ts" })).toBe("src/b.ts");
    expect(writtenPathFromToolCall("update_config", { file: "src/theme.config.ts" })).toBe("src/theme.config.ts");
  });

  test("eject is a write to src/app.config.ts, so the task must own it", () => {
    expect(writtenPathFromToolCall("eject", { kind: "section", id: "hero" })).toBe("src/app.config.ts");
  });

  test("read-only tools and malformed arguments write nothing", () => {
    expect(writtenPathFromToolCall("read_file", { path: "src/a.ts" })).toBeUndefined();
    expect(writtenPathFromToolCall("write_file", { path: 4 })).toBeUndefined();
    expect(writtenPathFromToolCall("update_config", {})).toBeUndefined();
  });
});
