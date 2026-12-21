import { describe, expect, it } from "bun:test";
import { isAutoImageChoice } from "../src/worker/image-choice";

describe("isAutoImageChoice", () => {
  it("is true when the approval row carries the auto image choice", () => {
    expect(isAutoImageChoice([{ data: {} }, { data: { intake: true, blueprintId: "b1", imageChoice: "auto" } }])).toBe(true);
  });

  it("is false for rows without it, null data, or another value", () => {
    expect(isAutoImageChoice([{ data: null }, { data: { blueprintId: "b1" } }, { data: { imageChoice: "choose" } }])).toBe(false);
  });
});

it("uses stock automatically for direct prompts and honors the latest explicit manual choice", () => {
  expect(isAutoImageChoice([{ data: null }, { data: {} }])).toBe(true);
  expect(isAutoImageChoice([{ data: { imageChoice: "auto" } }, { data: { imageChoice: "manual" } }])).toBe(false);
});
