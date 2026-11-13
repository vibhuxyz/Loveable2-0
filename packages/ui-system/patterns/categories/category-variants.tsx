"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePrefersReducedMotion } from "@/components/patterns/shared/reduced-motion";
import {
  CategoryCard,
  CategoryHeading,
  type CategoryGroup,
  type CategoryItem,
  type CategoryShape,
} from "@/components/patterns/categories/category-parts";

interface ViewProps {
  heading?: string;
  subheading?: string;
  items: readonly CategoryItem[];
}

const SCROLL_FRACTION = 0.8;

function Row({ items, shape, sizeClass, labelClass, className }: { items: readonly CategoryItem[]; shape: CategoryShape; sizeClass: string; labelClass?: string; className: string }) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.href + item.label}>
          <CategoryCard item={item} shape={shape} sizeClass={sizeClass} labelClass={labelClass} />
        </li>
      ))}
    </ul>
  );
}

export function ShowcaseView({ heading, subheading, items }: ViewProps) {
  return (
    <>
      <CategoryHeading heading={heading} subheading={subheading} isCentered />
      <Row items={items} shape="cutout" sizeClass="h-32 w-40" className="flex flex-wrap items-start justify-center gap-x-10 gap-y-8" />
    </>
  );
}

export function StripView({ items }: ViewProps) {
  return (
    <div className="border-y border-border py-3">
      <Row items={items} shape="circle" sizeClass="size-14" labelClass="text-xs font-semibold text-muted-foreground" className="flex flex-wrap items-start justify-center gap-x-6 gap-y-4" />
    </div>
  );
}

export function PlatesView({ heading, subheading, items }: ViewProps) {
  return (
    <>
      <CategoryHeading heading={heading} subheading={subheading} />
      <Row items={items} shape="circle" sizeClass="size-24 md:size-28" className="grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-6" />
    </>
  );
}

export function ScrollerView({ heading, subheading, items }: ViewProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const isReduced = usePrefersReducedMotion();
  function scrollBy(direction: 1 | -1) {
    const track = trackRef.current;
    if (track) track.scrollBy({ left: direction * track.clientWidth * SCROLL_FRACTION, behavior: isReduced ? "auto" : "smooth" });
  }
  return (
    <>
      <CategoryHeading heading={heading} subheading={subheading}>
        <div className="flex gap-2">
          <Button variant="secondary" size="icon" aria-label="Scroll back" onClick={() => scrollBy(-1)} className="rounded-full"><ChevronLeft aria-hidden="true" /></Button>
          <Button variant="secondary" size="icon" aria-label="Scroll forward" onClick={() => scrollBy(1)} className="rounded-full"><ChevronRight aria-hidden="true" /></Button>
        </div>
      </CategoryHeading>
      <ul ref={trackRef} className="flex snap-x gap-8 overflow-x-auto pb-2">
        {items.map((item) => (
          <li key={item.href + item.label} className="shrink-0 snap-start">
            <CategoryCard item={item} shape="cutout" sizeClass="size-32 md:size-36" labelClass="text-base text-muted-foreground" />
          </li>
        ))}
      </ul>
    </>
  );
}

export function TilesView({ heading, subheading, items }: ViewProps) {
  return (
    <>
      <CategoryHeading heading={heading} subheading={subheading} />
      <ul className="flex snap-x gap-4 overflow-x-auto pb-2">
        {items.map((item) => (
          <li key={item.href + item.label} className="w-40 shrink-0 snap-start md:w-56">
            <CategoryCard item={item} shape="tile" sizeClass="aspect-square w-full" labelClass="text-lg font-semibold" />
          </li>
        ))}
      </ul>
    </>
  );
}

export function GroupedView({ heading, subheading, groups }: { heading?: string; subheading?: string; groups: readonly CategoryGroup[] }) {
  return (
    <>
      <CategoryHeading heading={heading} subheading={subheading} />
      <div className="flex flex-col gap-10">
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className="mb-4 font-heading text-xl font-semibold text-foreground">{group.title}</h3>
            <Row items={group.items} shape="tile" sizeClass="aspect-square w-full" labelClass="font-medium" className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8" />
          </section>
        ))}
      </div>
    </>
  );
}
