"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CarouselControls } from "@/components/patterns/carousel/use-carousel";
import { Media, type MediaImage } from "@/components/patterns/shared/media";

export interface CircleSlide {
  title: string;
  body?: string;
  image: MediaImage;
}

function Peek({ slide, side }: { slide: CircleSlide; side: "left" | "right" }) {
  return (
    <div aria-hidden="true" className={`absolute top-1/2 hidden size-32 -translate-y-1/2 overflow-hidden rounded-full opacity-60 md:block ${side === "left" ? "-left-12" : "-right-12"}`}>
      <Media image={slide.image} fill />
    </div>
  );
}

export function CircleSlides({ slides, controls }: { slides: readonly CircleSlide[]; controls: CarouselControls }) {
  const { index, next, previous } = controls;
  const current = slides[index];
  const before = slides[(index - 1 + slides.length) % slides.length];
  const after = slides[(index + 1) % slides.length];
  if (!current || !before || !after) return null;
  return (
    <div className="relative mx-auto flex max-w-3xl flex-col items-center overflow-hidden px-4 py-12 text-center" aria-roledescription="carousel">
      {slides.length > 1 && (
        <>
          <Peek slide={before} side="left" />
          <Peek slide={after} side="right" />
        </>
      )}
      <h2 className="font-heading text-4xl font-bold uppercase tracking-tight md:text-5xl">{current.title}</h2>
      <div className="relative mt-6 size-64 overflow-hidden rounded-full bg-muted md:size-80" role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`}>
        <Media image={current.image} fill priority />
      </div>
      {current.body && <p className="mt-6 max-w-sm text-muted-foreground">{current.body}</p>}
      {slides.length > 1 && (
        <div className="mt-6 flex gap-6">
          <Button variant="ghost" size="icon" aria-label="Previous slide" onClick={previous} className="size-11 rounded-full">
            <ArrowLeft aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next slide" onClick={next} className="size-11 rounded-full">
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
