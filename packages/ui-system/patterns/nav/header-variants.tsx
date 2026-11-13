"use client";

import { ChevronDown, Clock, House, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionStack, BrandMark, HeaderRow, NavLinks, SearchField, type HeaderAction, type HeaderBrand, type HeaderLink } from "@/components/patterns/nav/header-parts";

export interface HeaderModel {
  brand: HeaderBrand;
  links: readonly HeaderLink[];
  search?: { placeholder: string };
  actions: readonly HeaderAction[];
  delivery?: { status: string; hours: string; address: string };
  location?: { label: string; value: string };
  utility?: { links: readonly { label: string; href: string }[]; tone: "primary" | "dark" | "muted" };
}

const UTILITY_TONE = {
  primary: "bg-primary text-primary-foreground",
  dark: "bg-foreground text-background",
  muted: "bg-muted text-foreground",
} as const;

export function DeliveryHeader({ model }: { model: HeaderModel }) {
  const { brand, delivery, search, actions } = model;
  const cart = actions.filter((action) => action.kind === "cart");
  const rest = actions.filter((action) => action.kind !== "cart");
  return (
    <HeaderRow className="py-3">
      <BrandMark brand={brand} />
      {delivery && (
        <div className="hidden flex-col gap-0.5 text-xs text-muted-foreground lg:flex">
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-success">
            {delivery.status} <ChevronDown aria-hidden="true" className="size-3.5" />
          </span>
          <span className="inline-flex items-center gap-1.5"><Clock aria-hidden="true" className="size-3.5" />{delivery.hours}</span>
          <span className="inline-flex items-center gap-1.5 text-foreground"><House aria-hidden="true" className="size-3.5" />{delivery.address}</span>
        </div>
      )}
      {search && <SearchField placeholder={search.placeholder} className="max-w-xl flex-1" />}
      <div className="ml-auto flex items-center gap-2">
        <ActionStack actions={rest} isLabelled={false} />
        {cart.map((action) => (
          <Button key={action.label} asChild variant="secondary" className="h-10 rounded-xl px-4">
            <a href={action.href}>{action.label}</a>
          </Button>
        ))}
      </div>
    </HeaderRow>
  );
}

export function LocationHeader({ model }: { model: HeaderModel }) {
  const { brand, location, actions } = model;
  return (
    <HeaderRow className="py-3">
      <BrandMark brand={{ ...brand, tagline: undefined }} />
      {location && (
        <button type="button" className="hidden items-center gap-3 text-sm md:flex">
          <span className="border-b-2 border-foreground pb-0.5 font-semibold">{location.label}</span>
          <span className="max-w-64 truncate text-muted-foreground">{location.value}</span>
          <ChevronDown aria-hidden="true" className="size-4 text-primary" />
        </button>
      )}
      <nav className="ml-auto hidden md:block" aria-label="Account">
        <ActionStack actions={actions} isLabelled isInline />
      </nav>
    </HeaderRow>
  );
}

export function FashionHeader({ model }: { model: HeaderModel }) {
  const { brand, links, search, actions } = model;
  return (
    <HeaderRow className="py-3">
      <BrandMark brand={{ ...brand, tagline: undefined }} />
      <nav aria-label="Primary" className="hidden lg:block">
        <NavLinks links={links} className="text-sm font-semibold uppercase tracking-wide" />
      </nav>
      {search && <SearchField placeholder={search.placeholder} className="ml-auto max-w-lg flex-1" />}
      <ActionStack actions={actions} isLabelled />
    </HeaderRow>
  );
}

export function StackedHeader({ model }: { model: HeaderModel }) {
  const { brand, links, search, actions, utility } = model;
  return (
    <div>
      {utility && (
        <div className={`${UTILITY_TONE[utility.tone]} text-sm`}>
          <HeaderRow className="py-2">
            {utility.links.map((link) => (
              <a key={link.href + link.label} href={link.href} className="transition-opacity hover:opacity-80">
                {link.label}
              </a>
            ))}
          </HeaderRow>
        </div>
      )}
      <HeaderRow className="py-4">
        <div className="hidden flex-1 md:block" />
        <BrandMark brand={{ ...brand, tagline: undefined }} isCentered />
        <div className="flex flex-1 items-center justify-end gap-3">
          {search && <SearchField placeholder={search.placeholder} className="hidden max-w-60 md:block" />}
          <ActionStack actions={actions} isLabelled={false} />
        </div>
      </HeaderRow>
      <nav aria-label="Primary" className="hidden justify-center pb-2 lg:flex">
        <NavLinks links={links} className="gap-8 text-base font-semibold" />
      </nav>
    </div>
  );
}

export function DarkHeader({ model }: { model: HeaderModel }) {
  const { brand, links, search, actions } = model;
  return (
    <HeaderRow className="py-3">
      <BrandMark brand={{ ...brand, tagline: undefined }} />
      <nav aria-label="Primary" className="hidden lg:block">
        <NavLinks links={links} className="gap-5 text-xs font-bold uppercase tracking-wider" />
      </nav>
      <div className="ml-auto flex items-center gap-3">
        {search && (
          <Button asChild variant="outline" className="hidden h-10 rounded-md border-background/30 bg-transparent px-4 text-xs font-bold uppercase tracking-wider text-background md:inline-flex">
            <a href="/search">
              <Search aria-hidden="true" />
              {search.placeholder}
            </a>
          </Button>
        )}
        <ActionStack actions={actions} isLabelled={false} />
      </div>
    </HeaderRow>
  );
}
