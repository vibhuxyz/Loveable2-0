import { ArrowRight, Inbox, SearchX, ShoppingBag } from "lucide-react";
import type { EmptyStateContent } from "@/components/patterns/empty/schema";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const EMPTY_ICONS = { inbox: Inbox, search: SearchX, cart: ShoppingBag } as const satisfies Record<EmptyStateContent["variant"], unknown>;

export function EmptyState({ variant, eyebrow, heading, body, action, secondaryAction }: EmptyStateContent) {
  const Icon = EMPTY_ICONS[variant];
  return (
    <section data-section="state.empty" data-variant={variant} className="bg-background px-4 py-16 text-foreground md:px-8 md:py-24">
      <Card className="mx-auto max-w-xl items-center gap-0 rounded-2xl px-6 py-12 text-center md:px-12">
        <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon aria-hidden="true" className="size-8" /></div>
        {eyebrow && <p className="mt-7 text-sm font-semibold uppercase tracking-widest text-primary">{eyebrow}</p>}
        <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight md:text-4xl">{heading}</h2>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">{body}</p>
        {(action || secondaryAction) && (
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {action && <Button asChild size="lg" className="h-12 rounded-full px-6"><a href={action.href}>{action.label}<ArrowRight aria-hidden="true" /></a></Button>}
            {secondaryAction && <Button asChild variant="outline" size="lg" className="h-12 rounded-full px-6"><a href={secondaryAction.href}>{secondaryAction.label}</a></Button>}
          </div>
        )}
      </Card>
    </section>
  );
}
