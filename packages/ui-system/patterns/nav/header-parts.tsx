"use client";

import { BadgePercent, ChevronDown, CircleHelp, Heart, Search, ShoppingBag, Smartphone, User } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface HeaderLink {
  label: string;
  href: string;
  badge?: string;
  children?: readonly { label: string; href: string }[];
}

export interface HeaderAction {
  kind: "profile" | "wishlist" | "cart" | "app" | "search" | "offers" | "help" | "link";
  label: string;
  href: string;
}

export interface HeaderBrand {
  name: string;
  href?: string;
  tagline?: string;
  logoSrc?: string;
}

const DEFAULT_HOME_HREF = "#";
const ACTION_ICONS = { profile: User, wishlist: Heart, cart: ShoppingBag, app: Smartphone, search: Search, offers: BadgePercent, help: CircleHelp, link: ChevronDown } as const;

export function BrandMark({ brand, isCentered = false }: { brand: HeaderBrand; isCentered?: boolean }) {
  return (
    <a href={brand.href ?? DEFAULT_HOME_HREF} className={`flex items-center gap-3 ${isCentered ? "justify-center" : ""}`}>
      {brand.logoSrc ? (
        <img src={brand.logoSrc} alt="" className="size-10 rounded-xl object-cover" />
      ) : (
        <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
          {brand.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="flex flex-col leading-tight">
        <span className="text-lg font-semibold tracking-tight">{brand.name}</span>
        {brand.tagline && <span className="text-xs text-muted-foreground">{brand.tagline}</span>}
      </span>
    </a>
  );
}

export function SearchField({ placeholder, className = "" }: { placeholder: string; className?: string }) {
  return (
    <div className={`relative w-full ${className}`}>
      <Label htmlFor="header-search" className="sr-only">
        {placeholder}
      </Label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id="header-search" type="search" placeholder={placeholder} className="h-11 rounded-xl border-0 bg-muted pl-11 shadow-none" />
    </div>
  );
}

export function ActionStack({ actions, isLabelled = true, isInline = false }: { actions: readonly HeaderAction[]; isLabelled?: boolean; isInline?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      {actions.map((action) => {
        const Icon = ACTION_ICONS[action.kind];
        return (
          <Button key={`${action.kind}-${action.label}`} asChild variant="ghost" className={isLabelled ? (isInline ? "h-auto gap-2 px-4 py-2 text-sm font-medium" : "h-auto flex-col gap-1 px-3 py-1.5 text-xs") : "size-10 p-0"}>
            <a href={action.href} aria-label={action.label}>
              <Icon aria-hidden="true" className="size-5" />
              {isLabelled && <span>{action.label}</span>}
            </a>
          </Button>
        );
      })}
    </div>
  );
}

export function NavLinks({ links, className = "" }: { links: readonly HeaderLink[]; className?: string }) {
  return (
    <ul className={`flex items-center gap-6 ${className}`}>
      {links.map((link) => (
        <li key={link.href + link.label} className="group relative">
          <a href={link.href} className="inline-flex items-center gap-1 py-2 text-sm font-medium transition-colors hover:text-primary">
            {link.label}
            {link.badge && <sup className="text-xs font-semibold text-primary">{link.badge}</sup>}
            {link.children && <ChevronDown aria-hidden="true" className="size-3.5" />}
          </a>
          {link.children && (
            <ul className="invisible absolute left-0 top-full z-20 min-w-48 rounded-xl border border-border bg-popover p-2 text-popover-foreground opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              {link.children.map((child) => (
                <li key={child.href + child.label}>
                  <a href={child.href} className="block rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted">
                    {child.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

export function HeaderRow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto flex w-full max-w-screen-2xl items-center gap-6 px-4 md:px-8 ${className}`}>{children}</div>;
}
