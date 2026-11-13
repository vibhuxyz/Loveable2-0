"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DarkHeader,
  DeliveryHeader,
  FashionHeader,
  LocationHeader,
  StackedHeader,
  type HeaderModel,
} from "@/components/patterns/nav/header-variants";

export type HeaderVariant = "delivery" | "location" | "fashion" | "stacked" | "dark";

export interface SiteHeaderProps extends HeaderModel {
  variant: HeaderVariant;
}

const SURFACE_CLASS = {
  delivery: "border-b border-border bg-background text-foreground",
  location: "border-b border-border bg-background text-foreground",
  fashion: "border-b border-border bg-background text-foreground",
  stacked: "border-b border-border bg-background text-foreground",
  dark: "bg-foreground text-background",
} as const satisfies Record<HeaderVariant, string>;

function VariantView({ variant, model }: { variant: HeaderVariant; model: HeaderModel }) {
  switch (variant) {
    case "delivery":
      return <DeliveryHeader model={model} />;
    case "location":
      return <LocationHeader model={model} />;
    case "fashion":
      return <FashionHeader model={model} />;
    case "stacked":
      return <StackedHeader model={model} />;
    case "dark":
      return <DarkHeader model={model} />;
    default: {
      const unhandled: never = variant;
      throw new Error(`Unhandled header variant ${String(unhandled)}`);
    }
  }
}

export function SiteHeader({ variant, ...model }: SiteHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  return (
    <header data-section="nav.header" data-variant={variant} className={`relative ${SURFACE_CLASS[variant]}`}>
      <VariantView variant={variant} model={model} />
      {model.links.length > 0 && (
        <div className="absolute right-4 top-3 lg:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setIsMenuOpen(true)}>
            <Menu aria-hidden="true" />
          </Button>
          <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{model.brand.name}</DialogTitle>
              </DialogHeader>
              <nav aria-label="Menu">
                <ul className="flex flex-col gap-1">
                  {model.links.map((link) => (
                    <li key={link.href + link.label}>
                      <a href={link.href} className="block rounded-lg px-3 py-2 text-base font-medium transition-colors hover:bg-muted">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </header>
  );
}
