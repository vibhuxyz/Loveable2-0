import type { CSSProperties } from "react";
import { buildSrcSet, intrinsicSize, transformedUrl } from "../image-url";
import { slotOrThrow } from "../slots";
import type { FocalPoint } from "../types";

export interface AppImageProps {
  readonly slot: string;
  readonly src: string;
  readonly alt: string;
  readonly focalPoint?: FocalPoint;
  readonly priority?: boolean;
  readonly className?: string;
}

function styleFor(aspectRatio: string, focalPoint: FocalPoint | undefined): CSSProperties {
  return {
    aspectRatio: aspectRatio.replace(":", " / "),
    objectFit: "cover",
    ...(focalPoint ? { objectPosition: `${focalPoint.x}% ${focalPoint.y}%` } : {}),
  };
}

export function AppImage({ slot, src, alt, focalPoint, priority = false, className }: AppImageProps) {
  const config = slotOrThrow(slot);
  const srcSet = buildSrcSet(src, config, focalPoint);
  const { width, height } = intrinsicSize(config);
  const middleWidth = config.widths[Math.floor(config.widths.length / 2)] ?? width;
  return (
    <img
      src={srcSet ? transformedUrl(src, { width: middleWidth, aspectRatio: config.aspectRatio, format: config.format, focalPoint }) : src}
      srcSet={srcSet || undefined}
      sizes={srcSet ? config.sizes : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      data-slot-name={slot}
      className={className}
      style={styleFor(config.aspectRatio, focalPoint)}
    />
  );
}
