import { describe, expect, it } from "bun:test";
import { supersededText } from "../src/features/agent/transcript/chips/superseded-text";

describe("supersededText", () => {
  it("drops Markdown markers so a flattened draft cannot render as one heading", () => {
    const preview = supersededText("## Simple Todo App\r\n\r\n- Added **filters**\r\n1. Saved in `localStorage`");

    expect(preview).toStartWith("Simple Todo App Added filters Saved in localStorage…");
  });

  it("keeps an absent draft absent", () => {
    expect(supersededText(null)).toBeNull();
  });
});
