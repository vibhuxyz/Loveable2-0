"use client";

import {
  GroupedView,
  PlatesView,
  ScrollerView,
  ShowcaseView,
  StripView,
  TilesView,
} from "@/components/patterns/categories/category-variants";
import { EmptyCategories, type CategoryGroup, type CategoryItem } from "@/components/patterns/categories/category-parts";

export type CategoryVariant = "showcase" | "strip" | "plates" | "scroller" | "tiles" | "grouped";

export interface CategoryBrowserProps {
  variant: CategoryVariant;
  heading?: string;
  subheading?: string;
  viewAll?: { label: string; href: string };
  items?: readonly CategoryItem[];
  groups?: readonly CategoryGroup[];
}

function VariantView({ variant, heading, subheading, items, groups }: Omit<CategoryBrowserProps, "viewAll">) {
  const flat = items ?? groups?.flatMap((group) => group.items) ?? [];
  switch (variant) {
    case "showcase":
      return <ShowcaseView heading={heading} subheading={subheading} items={flat} />;
    case "strip":
      return <StripView items={flat} />;
    case "plates":
      return <PlatesView heading={heading} subheading={subheading} items={flat} />;
    case "scroller":
      return <ScrollerView heading={heading} subheading={subheading} items={flat} />;
    case "tiles":
      return <TilesView heading={heading} subheading={subheading} items={flat} />;
    case "grouped":
      return <GroupedView heading={heading} subheading={subheading} groups={groups ?? [{ title: heading ?? "Categories", items: flat }]} />;
    default: {
      const unhandled: never = variant;
      throw new Error(`Unhandled category variant ${String(unhandled)}`);
    }
  }
}

export function CategoryBrowser({ viewAll, ...view }: CategoryBrowserProps) {
  const isEmpty = (view.items?.length ?? 0) === 0 && (view.groups?.length ?? 0) === 0;
  return (
    <section data-section="categories.browse" data-variant={view.variant} className="bg-background text-foreground">
      <div className="mx-auto w-full max-w-screen-xl px-4 py-10 md:px-8 md:py-14">
        {isEmpty ? <EmptyCategories /> : <VariantView {...view} />}
        {!isEmpty && viewAll && (
          <p className="mt-8 text-center"><a href={viewAll.href} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">{viewAll.label}</a></p>
        )}
      </div>
    </section>
  );
}
