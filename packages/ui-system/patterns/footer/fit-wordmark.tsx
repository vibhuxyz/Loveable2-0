"use client";

import { useEffect, useRef, useState } from "react";

const FALLBACK_FONT_SIZE = "clamp(6rem, 30vw, 30rem)";
const SIZE_PRECISION = 10;
const TRAILING_TRACKING = "0.05em";

export function FitWordmark({ text }: { text: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [fontSizePx, setFontSizePx] = useState<number | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const label = textRef.current;
    if (!container || !label) return;
    function fit() {
      if (!container || !label) return;
      const currentSize = Number.parseFloat(getComputedStyle(label).fontSize);
      const labelWidth = label.getBoundingClientRect().width;
      if (labelWidth === 0 || Number.isNaN(currentSize)) return;
      const fitted = (container.clientWidth / labelWidth) * currentSize;
      setFontSizePx(Math.floor(fitted * SIZE_PRECISION) / SIZE_PRECISION);
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div ref={containerRef} aria-hidden="true" className="w-full select-none overflow-hidden">
      <span
        ref={textRef}
        className="inline-block whitespace-nowrap font-heading font-bold uppercase leading-none tracking-tighter text-foreground/85"
        style={{ fontSize: fontSizePx ?? FALLBACK_FONT_SIZE, paddingRight: TRAILING_TRACKING }}
      >
        {text}
      </span>
    </div>
  );
}
