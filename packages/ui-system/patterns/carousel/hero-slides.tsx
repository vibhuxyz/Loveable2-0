"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CarouselControls } from "@/components/patterns/carousel/use-carousel";
import { Media, type MediaImage } from "@/components/patterns/shared/media";
import { ON_IMAGE_SCRIM_CLASS, ON_IMAGE_TEXT_CLASS } from "@/components/patterns/shared/on-image";

export interface HeroSlide {
  title: string;
  subtitle?: string;
  image: MediaImage;
  action?: { label: string; href: string };
  align?: "start" | "end";
}

function ArrowButton({ direction, onClick }: { direction: "previous" | "next"; onClick: () => void }) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={direction === "previous" ? "Previous slide" : "Next slide"}
      onClick={onClick}
      className={`absolute top-1/2 z-10 size-11 -translate-y-1/2 rounded-full border-background/60 bg-foreground/30 text-background backdrop-blur-sm hover:bg-foreground/50 ${direction === "previous" ? "left-4" : "right-4"}`}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}

function SlideCopy({ slide }: { slide: HeroSlide }) {
  const isEnd = slide.align === "end";
  return (
    <div className={`absolute inset-0 flex items-center px-16 md:px-24 ${isEnd ? "justify-end text-right" : "justify-start"} ${ON_IMAGE_TEXT_CLASS}`}>
      <div className="max-w-xl">
        <h2 className="font-heading text-4xl font-bold uppercase leading-none tracking-tight text-balance md:text-6xl">{slide.title}</h2>
        {slide.subtitle && <p className="mt-4 text-lg uppercase tracking-wide md:text-2xl">{slide.subtitle}</p>}
        {slide.action && (
          <Button asChild variant="outline" size="lg" className="mt-8 rounded-none border-current bg-transparent uppercase tracking-wider text-current hover:bg-background/10">
            <a href={slide.action.href}>{slide.action.label}</a>
          </Button>
        )}
      </div>
    </div>
  );
}

export function HeroSlides({ slides, controls, thumbs }: { slides: readonly HeroSlide[]; controls: CarouselControls; thumbs: boolean }) {
  const { index, next, previous, goTo, canAutoPlay, isPlaying, togglePlaying } = controls;
  return (
    <div className="relative isolate min-h-128 overflow-hidden bg-muted md:min-h-160" aria-roledescription="carousel">
      <div className="absolute inset-0 flex transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((slide, slideIndex) => (
          <div key={slide.title + slideIndex} className="relative h-full min-w-full" role="group" aria-roledescription="slide" aria-label={`${slideIndex + 1} of ${slides.length}`} aria-hidden={slideIndex !== index}>
            <Media image={slide.image} fill priority={slideIndex === 0} />
            <div aria-hidden="true" className={`absolute inset-0 ${ON_IMAGE_SCRIM_CLASS}`} />
            <SlideCopy slide={slide} />
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <>
          <ArrowButton direction="previous" onClick={previous} />
          <ArrowButton direction="next" onClick={next} />
        </>
      )}
      <div className={`absolute inset-x-0 bottom-4 z-10 flex items-center justify-center gap-4 ${ON_IMAGE_TEXT_CLASS}`}>
        {thumbs ? (
          <ul className="flex gap-2">
            {slides.map((slide, slideIndex) => (
              <li key={slide.title + slideIndex}>
                <button type="button" aria-label={`Show slide ${slideIndex + 1}`} aria-current={slideIndex === index} onClick={() => goTo(slideIndex)} className={`relative block h-12 w-20 overflow-hidden border-2 transition-opacity ${slideIndex === index ? "border-current" : "border-transparent opacity-60 hover:opacity-100"}`}>
                  <Media image={slide.image} fill />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="flex gap-2">
            {slides.map((slide, slideIndex) => (
              <li key={slide.title + slideIndex}>
                <button type="button" aria-label={`Show slide ${slideIndex + 1}`} aria-current={slideIndex === index} onClick={() => goTo(slideIndex)} className={`block size-2.5 rounded-full bg-current transition-opacity ${slideIndex === index ? "opacity-100" : "opacity-40 hover:opacity-70"}`} />
              </li>
            ))}
          </ul>
        )}
        {canAutoPlay && (
          <button type="button" aria-pressed={isPlaying} aria-label={isPlaying ? "Pause slideshow" : "Play slideshow"} onClick={togglePlaying} className="flex size-8 items-center justify-center rounded-full border border-current">
            {isPlaying ? <Pause aria-hidden="true" className="size-3.5" /> : <Play aria-hidden="true" className="size-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}
