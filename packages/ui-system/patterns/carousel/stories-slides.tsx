"use client";

import { ChevronLeft, ChevronRight, CircleCheck, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CarouselControls } from "@/components/patterns/carousel/use-carousel";
import { Media, type MediaImage } from "@/components/patterns/shared/media";

export interface StorySlide {
  title: string;
  image: MediaImage;
  quote?: string;
  author?: { name: string; meta?: string; avatarSrc?: string };
  rating?: number;
  ratingLabel?: string;
  tag?: string;
}

export interface StoryStripItem {
  title: string;
  body: string;
  tone: "success" | "primary" | "danger" | "warning";
}

const STRIP_TONE_CLASS = {
  success: "bg-success/15 text-success",
  primary: "bg-primary/10 text-primary",
  danger: "bg-destructive/10 text-destructive",
  warning: "bg-warning/20 text-warning-foreground",
} as const satisfies Record<StoryStripItem["tone"], string>;

const MAX_STARS = 5;
const PAD_LENGTH = 2;

function Avatar({ author, size }: { author: NonNullable<StorySlide["author"]>; size: string }) {
  if (author.avatarSrc) return <img src={author.avatarSrc} alt={author.name} className={`${size} rounded-full object-cover`} />;
  return <span role="img" aria-label={author.name} className={`${size} flex items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground`}>{author.name.slice(0, 1).toUpperCase()}</span>;
}

export function StoriesSlides({ eyebrow, slides, strip, controls }: { eyebrow?: string; slides: readonly StorySlide[]; strip?: readonly StoryStripItem[]; controls: CarouselControls }) {
  const { index, next, previous, goTo } = controls;
  const current = slides[index];
  if (!current) return null;
  return (
    <div aria-roledescription="carousel">
      <div className="mx-auto grid max-w-screen-xl items-center gap-10 px-4 py-10 md:grid-cols-2 md:px-8">
        <div className="relative">
          <div className="relative aspect-4/3 overflow-hidden rounded-3xl bg-muted shadow-lg" role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`}>
            <Media image={current.image} fill priority />
            {current.tag && <span className="absolute bottom-4 left-4 rounded-xl bg-background px-4 py-2 text-sm font-semibold text-foreground shadow-md">{current.tag}</span>}
          </div>
          <Button variant="outline" size="icon" aria-label="Previous story" onClick={previous} className="absolute -left-4 top-1/2 size-10 -translate-y-1/2 rounded-full bg-background shadow-md"><ChevronLeft aria-hidden="true" /></Button>
          <Button variant="outline" size="icon" aria-label="Next story" onClick={next} className="absolute -right-4 top-1/2 size-10 -translate-y-1/2 rounded-full bg-background shadow-md"><ChevronRight aria-hidden="true" /></Button>
          <ul className="mt-4 flex justify-center gap-2">
            {slides.map((slide, slideIndex) => (
              <li key={slide.title + slideIndex}>
                <button type="button" aria-label={`Show story ${slideIndex + 1}`} aria-current={slideIndex === index} onClick={() => goTo(slideIndex)} className={`block h-1.5 rounded-full transition-colors ${slideIndex === index ? "w-8 bg-primary" : "w-4 bg-primary/25 hover:bg-primary/50"}`} />
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-5">
          {eyebrow && <p className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</p>}
          <h2 className="text-4xl font-bold leading-tight tracking-tight text-foreground text-balance md:text-5xl">{current.title}</h2>
          {current.quote && <blockquote className="text-lg text-muted-foreground">“{current.quote}”</blockquote>}
          {current.author && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Avatar author={current.author} size="size-12" />
                <div>
                  <p className="font-semibold text-foreground">{current.author.name}</p>
                  {current.author.meta && <p className="text-sm text-muted-foreground">{current.author.meta}</p>}
                </div>
              </div>
              {current.rating !== undefined && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground" aria-label={`${current.rating} out of ${MAX_STARS}`}>
                  {Array.from({ length: MAX_STARS }, (_, starIndex) => <Star key={starIndex} aria-hidden="true" className={`size-4 ${starIndex < Math.round(current.rating ?? 0) ? "fill-warning text-warning" : "text-border"}`} />)}
                  <span className="font-bold text-foreground">{current.rating.toFixed(1)}</span>
                  {current.ratingLabel && <span>({current.ratingLabel})</span>}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {slides.map((slide, slideIndex) =>
              slide.author ? (
                <button key={slide.title + slideIndex} type="button" aria-label={`Story by ${slide.author.name}`} aria-current={slideIndex === index} onClick={() => goTo(slideIndex)} className={`rounded-full ring-offset-2 transition-shadow ${slideIndex === index ? "ring-2 ring-primary" : "opacity-80 hover:opacity-100"}`}>
                  <Avatar author={slide.author} size="size-10" />
                </button>
              ) : null,
            )}
            <span className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
              <Button variant="ghost" size="icon" aria-label="Previous story" onClick={previous} className="size-8 rounded-full"><ChevronLeft aria-hidden="true" /></Button>
              {String(index + 1).padStart(PAD_LENGTH, "0")} / {String(slides.length).padStart(PAD_LENGTH, "0")}
              <Button variant="ghost" size="icon" aria-label="Next story" onClick={next} className="size-8 rounded-full bg-primary/10 text-primary"><ChevronRight aria-hidden="true" /></Button>
            </span>
          </div>
        </div>
      </div>
      {strip && strip.length > 0 && (
        <ul className="bg-muted/60 py-6">
          <li className="mx-auto grid max-w-screen-xl gap-6 px-4 sm:grid-cols-2 md:grid-cols-4 md:px-8">
            {strip.map((item) => (
              <p key={item.title} className="flex items-center gap-3">
                <span aria-hidden="true" className={`flex size-11 shrink-0 items-center justify-center rounded-full ${STRIP_TONE_CLASS[item.tone]}`}><CircleCheck className="size-5" /></span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                  <span className="block text-xs text-muted-foreground">{item.body}</span>
                </span>
              </p>
            ))}
          </li>
        </ul>
      )}
    </div>
  );
}
