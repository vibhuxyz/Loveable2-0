import {
  PLACEHOLDER_BOTTOM_GRAY,
  PLACEHOLDER_DEFAULT_ASPECT,
  PLACEHOLDER_LONG_SIDE_PX,
  PLACEHOLDER_MIME_TYPE,
  PLACEHOLDER_MIN_SIDE_PX,
  PLACEHOLDER_TOP_GRAY,
} from "./constants";
import { encodeGrayscaleGradientPng } from "./png";

const ASPECT_PATTERN = /^(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)$/i;

export interface PlaceholderImage {
  readonly bytes: Uint8Array;
  readonly mimeType: typeof PLACEHOLDER_MIME_TYPE;
  readonly width: number;
  readonly height: number;
}

export function placeholderSize(aspectRatio: string | undefined): { width: number; height: number } {
  const match = aspectRatio ? ASPECT_PATTERN.exec(aspectRatio.trim()) : null;
  const ratioWidth = Number(match?.[1]);
  const ratioHeight = Number(match?.[2]);
  const isUsable = match !== null && ratioWidth > 0 && ratioHeight > 0;
  const aspect = isUsable ? { width: ratioWidth, height: ratioHeight } : PLACEHOLDER_DEFAULT_ASPECT;
  const scale = PLACEHOLDER_LONG_SIDE_PX / Math.max(aspect.width, aspect.height);
  return {
    width: Math.max(PLACEHOLDER_MIN_SIDE_PX, Math.round(aspect.width * scale)),
    height: Math.max(PLACEHOLDER_MIN_SIDE_PX, Math.round(aspect.height * scale)),
  };
}

export function createPlaceholderImage(aspectRatio: string | undefined): PlaceholderImage {
  const { width, height } = placeholderSize(aspectRatio);
  const bytes = encodeGrayscaleGradientPng({ width, height, topGray: PLACEHOLDER_TOP_GRAY, bottomGray: PLACEHOLDER_BOTTOM_GRAY });
  return { bytes, mimeType: PLACEHOLDER_MIME_TYPE, width, height };
}
