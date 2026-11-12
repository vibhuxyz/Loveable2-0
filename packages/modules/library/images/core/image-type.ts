import type { ImageType } from "./schema";

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const RIFF_END = 4;
const WEBP_START = 8;
const WEBP_END = 12;

export function matchesImageType(bytes: Uint8Array, mimeType: ImageType): boolean {
  switch (mimeType) {
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return PNG_SIGNATURE.every((value, index) => bytes[index] === value);
    case "image/webp":
      return new TextDecoder().decode(bytes.subarray(0, RIFF_END)) === "RIFF" && new TextDecoder().decode(bytes.subarray(WEBP_START, WEBP_END)) === "WEBP";
    default: {
      const unhandled: never = mimeType;
      throw new Error(`Unhandled image type ${String(unhandled)}`);
    }
  }
}
