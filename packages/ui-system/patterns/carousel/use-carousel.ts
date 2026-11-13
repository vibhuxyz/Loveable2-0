"use client";

import { useCallback, useEffect, useState } from "react";

const DEFAULT_INTERVAL_SECONDS = 6;
const MS_PER_SECOND = 1000;

export interface CarouselControls {
  readonly index: number;
  readonly isPlaying: boolean;
  readonly canAutoPlay: boolean;
  readonly next: () => void;
  readonly previous: () => void;
  readonly goTo: (index: number) => void;
  readonly togglePlaying: () => void;
}

export function useCarousel(count: number, options: { isAutoPlay: boolean; isReduced: boolean; intervalSeconds?: number }): CarouselControls {
  const { isReduced } = options;
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(options.isAutoPlay && !isReduced);
  const next = useCallback(() => setIndex((current) => (current + 1) % count), [count]);
  const previous = useCallback(() => setIndex((current) => (current - 1 + count) % count), [count]);

  useEffect(() => {
    if (!isPlaying || isReduced || count < 2) return;
    const timer = setInterval(next, (options.intervalSeconds ?? DEFAULT_INTERVAL_SECONDS) * MS_PER_SECOND);
    return () => clearInterval(timer);
  }, [isPlaying, isReduced, count, next, options.intervalSeconds]);

  return {
    index,
    isPlaying: isPlaying && !isReduced,
    canAutoPlay: options.isAutoPlay && !isReduced && count > 1,
    next,
    previous,
    goTo: setIndex,
    togglePlaying: () => setIsPlaying((current) => !current),
  };
}
