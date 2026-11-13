import { ArrowRight, Inbox, SearchX, ShoppingBag } from "lucide-react";

const EMPTY_ICONS = { inbox: Inbox, search: SearchX, cart: ShoppingBag } as const;

export interface EmptyStateProps {
  variant: keyof typeof EMPTY_ICONS;
  eyebrow?: string;
  heading: string;
  body: string;
  action?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
}

export function EmptyState({ variant, eyebrow, heading, body, action, secondaryAction }: EmptyStateProps) {
  const Icon = EMPTY_ICONS[variant];
  return (
    <section data-section="state.empty" data-variant={variant} className="bg-background px-4 py-16 text-foreground md:px-8 md:py-24">
      <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-border bg-card px-6 py-12 text-center shadow-sm md:px-12">
        <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon aria-hidden="true" className="size-8" /></div>
        {eyebrow && <p className="mt-7 text-sm font-semibold uppercase tracking-widest text-primary">{eyebrow}</p>}
        <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight md:text-4xl">{heading}</h2>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">{body}</p>
        {(action || secondaryAction) && <div className="mt-8 flex flex-wrap justify-center gap-3">
          {action && <a href={action.href} className="inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{action.label}<ArrowRight aria-hidden="true" className="size-4" /></a>}
          {secondaryAction && <a href={secondaryAction.href} className="inline-flex h-12 items-center rounded-full border border-border px-6 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{secondaryAction.label}</a>}
        </div>}
      </div>
    </section>
  );
}
