"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/utils";
import { Media, type MediaImage } from "@/components/patterns/shared/media";

export interface CategoryItem {
  label: string;
  href: string;
  image: MediaImage;
  badge?: string;
}

export interface CategoryGroup {
  title: string;
  items: readonly CategoryItem[];
}

export type CategoryShape = "cutout" | "circle" | "tile";

const SHAPE_FRAME_CLASS: Record<CategoryShape, string> = {
  cutout: "bg-transparent",
  circle: "rounded-full bg-muted shadow-md",
  tile: "rounded-2xl bg-muted",
};

const SHAPE_IMAGE_CLASS: Record<CategoryShape, string> = {
  cutout: "object-contain",
  circle: "object-cover",
  tile: "object-contain p-3",
};

export function CategoryHeading({ heading, subheading, isCentered, children }: { heading?: string; subheading?: string; isCentered?: boolean; children?: ReactNode }) {
  if (!heading && !children) return null;
  return (
    <div className={cn("mb-8 flex items-end justify-between gap-4", isCentered && "justify-center text-center")}>
      <div>
        {heading && <h2 className="font-heading text-2xl font-semibold text-foreground md:text-3xl">{heading}</h2>}
        {subheading && <p className="mt-1 text-sm text-muted-foreground">{subheading}</p>}
      </div>
      {children}
    </div>
  );
}

export function CategoryCard({ item, shape, sizeClass, labelClass }: { item: CategoryItem; shape: CategoryShape; sizeClass: string; labelClass?: string }) {
  return (
    <a href={item.href} className="group relative flex flex-col items-center gap-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className={cn("relative block", sizeClass)}>
        <Media image={item.image} fill sizes="200px" className={SHAPE_FRAME_CLASS[shape]} imageClassName={cn(SHAPE_IMAGE_CLASS[shape], "motion-safe:transition-transform motion-safe:group-hover:scale-105")} />
        {item.badge && <Badge className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-sm uppercase">{item.badge}</Badge>}
      </span>
      <span className={cn("text-sm text-foreground", labelClass)}>{item.label}</span>
    </a>
  );
}

export function EmptyCategories() {
  return <p className="py-8 text-center text-sm text-muted-foreground">No categories to show yet.</p>;
}
