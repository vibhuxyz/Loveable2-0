"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Media, type MediaImage } from "@/components/patterns/shared/media";
import { usePrefersReducedMotion } from "@/components/patterns/shared/reduced-motion";

export interface RailSlide {
  title: string;
  body?: string;
  image: MediaImage;
  action?: { label: string; href: string };
  meta?: string;
  price?: string;
  compareAtPrice?: string;
  discountLabel?: string;
  badges?: readonly string[];
  isUnavailable?: boolean;
}

function RailCard({ slide }: { slide: RailSlide }) {
  return (
    <Card className="w-56 shrink-0 snap-start gap-0 overflow-hidden rounded-2xl py-0 md:w-60">
      <div className="relative aspect-4/3 bg-muted">
        <Media image={slide.image} fill />
        {slide.badges && (
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {slide.badges.map((badge) => (
              <Badge key={badge} variant="secondary" className="bg-background/90">
                {badge}
              </Badge>
            ))}
          </div>
        )}
        {slide.isUnavailable && (
          <div className="absolute inset-x-0 bottom-0 bg-foreground/60 py-2 text-center text-xs font-semibold uppercase tracking-wide text-background">Out of stock</div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="line-clamp-1 font-semibold text-foreground">{slide.title}</h3>
        {slide.body && <p className="line-clamp-1 text-sm text-muted-foreground">{slide.body}</p>}
        {slide.meta && <p className="text-xs text-muted-foreground">{slide.meta}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            {slide.price && <span className="text-lg font-bold text-foreground">{slide.price}</span>}
            {slide.compareAtPrice && <span className="text-muted-foreground line-through">{slide.compareAtPrice}</span>}
            {slide.discountLabel && <span className="text-xs font-semibold text-success">{slide.discountLabel}</span>}
          </p>
          {slide.action && !slide.isUnavailable && (
            <Button asChild size="sm" className="rounded-lg">
              <a href={slide.action.href}>{slide.action.label}</a>
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export function ProductRail({ slides, viewAll }: { slides: readonly RailSlide[]; viewAll?: { label: string; href: string } }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const isReduced = usePrefersReducedMotion();
  function scrollBy(direction: 1 | -1) {
    const track = trackRef.current;
    if (track) track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: isReduced ? "auto" : "smooth" });
  }
  return (
    <div className="relative" aria-roledescription="carousel">
      <ul ref={trackRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:px-8">
        {slides.map((slide, index) => (
          <li key={slide.title + index} className="contents">
            <RailCard slide={slide} />
          </li>
        ))}
        {viewAll && (
          <li className="contents">
            <a href={viewAll.href} className="flex w-56 shrink-0 snap-start flex-col items-center justify-center rounded-2xl border border-dashed border-border text-center transition-colors hover:bg-muted md:w-60">
              <span className="text-lg font-bold text-primary">{viewAll.label}</span>
              <span className="text-sm text-muted-foreground">See full collection</span>
            </a>
          </li>
        )}
      </ul>
      <Button variant="outline" size="icon" aria-label="Scroll back" onClick={() => scrollBy(-1)} className="absolute left-1 top-1/3 size-10 rounded-full bg-background shadow-md">
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button variant="outline" size="icon" aria-label="Scroll forward" onClick={() => scrollBy(1)} className="absolute right-1 top-1/3 size-10 rounded-full bg-background shadow-md">
        <ChevronRight aria-hidden="true" />
      </Button>
    </div>
  );
}
