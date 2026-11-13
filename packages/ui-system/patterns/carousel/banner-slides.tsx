"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { CarouselControls } from "@/components/patterns/carousel/use-carousel";
import { Media, type MediaImage } from "@/components/patterns/shared/media";
import { ON_IMAGE_SCRIM_CLASS, ON_IMAGE_TEXT_CLASS } from "@/components/patterns/shared/on-image";
import { usePrefersReducedMotion } from "@/components/patterns/shared/reduced-motion";

export interface BannerSlide {
  title: string;
  subtitle?: string;
  image: MediaImage;
  action?: { label: string; href: string };
  sponsor?: { name: string; logoSrc?: string };
}

function SponsorChip({ sponsor }: { sponsor: NonNullable<BannerSlide["sponsor"]> }) {
  return (
    <div className="absolute right-4 top-0 z-10 flex min-w-24 flex-col items-center gap-1 rounded-b-xl bg-background px-3 pb-2 pt-1.5 text-foreground shadow-sm">
      <span className="text-xs text-muted-foreground">Powered by</span>
      {sponsor.logoSrc ? <img src={sponsor.logoSrc} alt={sponsor.name} className="h-6 w-auto max-w-20 object-contain" /> : <span className="text-sm font-bold">{sponsor.name}</span>}
    </div>
  );
}

function BannerCard({ slide, isPriority }: { slide: BannerSlide; isPriority: boolean }) {
  return (
    <div className="relative isolate h-64 overflow-hidden rounded-3xl bg-muted">
      <Media image={slide.image} fill priority={isPriority} />
      <div aria-hidden="true" className={`absolute inset-0 ${ON_IMAGE_SCRIM_CLASS}`} />
      {slide.sponsor && <SponsorChip sponsor={slide.sponsor} />}
      <div className={`absolute inset-0 flex flex-col items-start justify-between p-6 pr-28 ${ON_IMAGE_TEXT_CLASS}`}>
        <div>
          <h3 className="font-heading text-3xl font-extrabold leading-tight text-balance md:text-4xl">{slide.title}</h3>
          {slide.subtitle && <p className="mt-2 text-lg leading-snug">{slide.subtitle}</p>}
        </div>
        {slide.action && (
          <Button asChild size="lg" className="rounded-full bg-background px-8 font-extrabold uppercase text-foreground hover:bg-background/90">
            <a href={slide.action.href}>{slide.action.label}</a>
          </Button>
        )}
      </div>
    </div>
  );
}

function CounterPill({ controls, count }: { controls: CarouselControls; count: number }) {
  const dotClass = "size-2.5 rounded-full bg-muted-foreground/40 outline-none hover:bg-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="mt-4 flex items-center justify-center gap-3">
      <button type="button" aria-label="Previous banner" onClick={controls.previous} className={dotClass} />
      <span className="rounded-full bg-foreground px-3 py-1 text-xs font-bold text-background" aria-live="polite">{controls.index + 1}/{count}</span>
      <button type="button" aria-label="Next banner" onClick={controls.next} className={dotClass} />
    </div>
  );
}

export function BannerSlides({ slides, controls }: { slides: readonly BannerSlide[]; controls: CarouselControls }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const isReduced = usePrefersReducedMotion();
  const { index } = controls;
  useEffect(() => {
    const track = trackRef.current;
    const card = track?.children.item(index);
    if (!track || !(card instanceof HTMLElement)) return;
    track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: isReduced ? "auto" : "smooth" });
  }, [index, isReduced]);
  return (
    <div className="mx-auto w-full max-w-screen-xl px-4 md:px-8" aria-roledescription="carousel">
      <ul ref={trackRef} className="-mx-2 flex snap-x snap-mandatory overflow-x-auto pb-1">
        {slides.map((slide, slideIndex) => (
          <li key={slide.title + slideIndex} className="w-5/6 shrink-0 snap-start px-2 md:w-1/3" aria-label={`${slideIndex + 1} of ${slides.length}`}>
            <BannerCard slide={slide} isPriority={slideIndex === 0} />
          </li>
        ))}
      </ul>
      <CounterPill controls={controls} count={slides.length} />
    </div>
  );
}
