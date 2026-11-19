import { describe, expect, it } from "bun:test";
import { inflateSync } from "node:zlib";
import { sniffImageMime } from "../stock-search/sniff-image-mime";
import { createPlaceholderImage, placeholderSize } from "./placeholder-image";

function readHeader(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

describe("placeholder image", () => {
  it("is a valid PNG with the requested proportions", () => {
    const image = createPlaceholderImage("16:9");
    expect(sniffImageMime(image.bytes)).toBe("image/png");
    expect(readHeader(image.bytes)).toEqual({ width: 1600, height: 900 });
    expect(image.bytes.byteLength).toBeLessThan(200_000);
  });

  it("decodes to the expected pixel rows", () => {
    const image = createPlaceholderImage("1:1");
    const view = new DataView(image.bytes.buffer, image.bytes.byteOffset, image.bytes.byteLength);
    const dataLength = view.getUint32(33);
    const raw = inflateSync(image.bytes.subarray(41, 41 + dataLength));
    expect(raw.length).toBe((image.width + 1) * image.height);
  });

  it("sizes portrait, square and unreadable ratios", () => {
    expect(placeholderSize("3:4")).toEqual({ width: 1200, height: 1600 });
    expect(placeholderSize("1:1")).toEqual({ width: 1600, height: 1600 });
    expect(placeholderSize("wide")).toEqual({ width: 1600, height: 900 });
    expect(placeholderSize(undefined)).toEqual({ width: 1600, height: 900 });
    expect(placeholderSize("0:5")).toEqual({ width: 1600, height: 900 });
  });
});
