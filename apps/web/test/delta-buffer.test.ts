import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { createDeltaBuffer } from "../src/features/agent/store/delta-buffer";

let queued: Array<() => void> = [];

beforeEach(() => {
  queued = [];
  globalThis.requestAnimationFrame = ((callback: () => void) => queued.push(callback)) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = (() => {
    queued = [];
  }) as typeof cancelAnimationFrame;
});

afterEach(() => {
  queued = [];
});

describe("delta buffer", () => {
  it("joins every chunk that arrives within one frame into a single flush", () => {
    const flushed: string[] = [];
    const buffer = createDeltaBuffer((text) => flushed.push(text));
    buffer.push("Hel");
    buffer.push("lo");
    expect(queued.length).toBe(1);
    queued[0]?.();
    expect(flushed).toEqual(["Hello"]);
  });

  it("drops buffered text when the full message arrives first", () => {
    const flushed: string[] = [];
    const buffer = createDeltaBuffer((text) => flushed.push(text));
    buffer.push("partial");
    buffer.discard();
    expect(queued.length).toBe(0);
    expect(flushed).toEqual([]);
  });
});
