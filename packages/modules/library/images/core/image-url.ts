import type { FocalPoint } from "./types";
import type { SlotConfig } from "./schema";

const CLOUDINARY_UPLOAD_MARKER = "https://res.cloudinary.com/";
const UPLOAD_SEGMENT = "/image/upload/";
const FRACTION_DIGITS = 3;
const PERCENT = 100;

export function isCloudinaryUrl(url: string): boolean {
  return url.startsWith(CLOUDINARY_UPLOAD_MARKER) && url.includes(UPLOAD_SEGMENT);
}

function fraction(percent: number): string {
  return (Math.min(Math.max(percent, 0), PERCENT) / PERCENT).toFixed(FRACTION_DIGITS).replace(/0+$/, "").replace(/\.$/, "") || "0";
}

export interface TransformOptions {
  readonly width: number;
  readonly aspectRatio: SlotConfig["aspectRatio"];
  readonly format: SlotConfig["format"];
  readonly focalPoint?: FocalPoint | undefined;
}

export function transformedUrl(url: string, options: TransformOptions): string {
  if (!isCloudinaryUrl(url)) return url;
  const { width, aspectRatio, format, focalPoint } = options;
  const gravity = focalPoint ? `g_xy_center,x_${fraction(focalPoint.x)},y_${fraction(focalPoint.y)}` : "g_auto";
  const transformation = `f_${format},q_auto,c_fill,ar_${aspectRatio},w_${width},${gravity}`;
  const index = url.indexOf(UPLOAD_SEGMENT) + UPLOAD_SEGMENT.length;
  return `${url.slice(0, index)}${transformation}/${url.slice(index)}`;
}

export function buildSrcSet(url: string, slot: SlotConfig, focalPoint?: FocalPoint): string {
  if (!isCloudinaryUrl(url)) return "";
  return slot.widths.map((width) => `${transformedUrl(url, { width, aspectRatio: slot.aspectRatio, format: slot.format, focalPoint })} ${width}w`).join(", ");
}

export function ratioParts(aspectRatio: SlotConfig["aspectRatio"]): { width: number; height: number } {
  const [width, height] = aspectRatio.split(":").map(Number);
  return { width: width ?? 1, height: height ?? 1 };
}

export function intrinsicSize(slot: SlotConfig): { width: number; height: number } {
  const largest = slot.widths[slot.widths.length - 1] ?? 1;
  const { width, height } = ratioParts(slot.aspectRatio);
  return { width: largest, height: Math.round((largest * height) / width) };
}
