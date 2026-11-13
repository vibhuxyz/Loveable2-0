"use client";

import { BannerSlides } from "@/components/patterns/carousel/banner-slides";
import { CircleSlides } from "@/components/patterns/carousel/circle-slides";
import { HeroSlides } from "@/components/patterns/carousel/hero-slides";
import { ProductRail, type RailSlide } from "@/components/patterns/carousel/product-rail";
import { StoriesSlides, type StoryStripItem, type StorySlide } from "@/components/patterns/carousel/stories-slides";
import { useCarousel } from "@/components/patterns/carousel/use-carousel";
import { usePrefersReducedMotion } from "@/components/patterns/shared/reduced-motion";

export type CarouselVariant = "hero" | "hero-thumbs" | "circle" | "rail" | "stories" | "banners";

export interface CarouselSliderProps {
  variant: CarouselVariant;
  eyebrow?: string;
  heading?: string;
  viewAll?: { label: string; href: string };
  isAutoPlay?: boolean;
  intervalSeconds?: number;
  strip?: readonly StoryStripItem[];
  slides: readonly (RailSlide & StorySlide & { sponsor?: { name: string; logoSrc?: string } } & { subtitle?: string; align?: "start" | "end" })[];
}

export function CarouselSlider({ variant, eyebrow, heading, viewAll, isAutoPlay = false, intervalSeconds, strip, slides }: CarouselSliderProps) {
  const isReduced = usePrefersReducedMotion();
  const controls = useCarousel(slides.length, { isAutoPlay, isReduced, intervalSeconds });
  return (
    <section data-section="carousel.slider" data-variant={variant} aria-label={heading ?? "Carousel"} className="py-4">
      {(eyebrow || heading) && variant === "rail" && (
        <header className="mb-6 px-4 text-center md:px-8">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-widest text-primary">{eyebrow}</p>}
          {heading && <h2 className="mt-1 text-3xl font-bold tracking-tight text-foreground">{heading}</h2>}
        </header>
      )}
      {variant === "rail" && <ProductRail slides={slides} viewAll={viewAll} />}
      {variant === "stories" && <StoriesSlides eyebrow={eyebrow} slides={slides} strip={strip} controls={controls} />}
      {variant === "banners" && <BannerSlides slides={slides} controls={controls} />}
      {variant === "circle" && <CircleSlides slides={slides} controls={controls} />}
      {(variant === "hero" || variant === "hero-thumbs") && <HeroSlides slides={slides} controls={controls} thumbs={variant === "hero-thumbs"} />}
    </section>
  );
}
