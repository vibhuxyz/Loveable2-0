import type { ReactNode } from "react";
import { cn } from "@/components/ui/utils";

export interface SplitFormProps {
  brand?: string;
  heading: string;
  description?: string;
  media: ReactNode;
  footer?: ReactNode;
  isMediaFirst?: boolean;
  children: ReactNode;
}

export function SplitForm({ brand, heading, description, media, footer, isMediaFirst = false, children }: SplitFormProps) {
  return (
    <section className="mx-auto grid w-full max-w-screen-xl gap-8 px-4 py-10 md:px-8 lg:min-h-200 lg:grid-cols-2">
      <div className={cn("flex flex-col justify-center py-6 lg:px-8", isMediaFirst && "lg:order-2")}>
        <div className="mx-auto w-full max-w-md">
          {brand && <p className="mb-12 font-heading text-lg font-semibold text-foreground">{brand}</p>}
          <h1 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground md:text-4xl">{heading}</h1>
          {description && <p className="mt-3 text-base text-muted-foreground">{description}</p>}
          <div className="mt-8 space-y-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </div>
      <div className="relative min-h-96 overflow-hidden rounded-3xl bg-muted lg:min-h-0">{media}</div>
    </section>
  );
}

export interface MediaCaptionProps {
  headline?: string;
  quote?: { text: string; name: string; role?: string };
  highlights?: readonly string[];
}

export function MediaCaption({ headline, quote, highlights = [] }: MediaCaptionProps) {
  return (
    <div className="absolute inset-x-0 bottom-0 space-y-5 bg-linear-to-t from-foreground/85 via-foreground/45 to-transparent p-6 pt-24 text-background md:p-8 md:pt-32">
      {headline && <p className="max-w-lg font-heading text-2xl leading-tight font-semibold text-balance md:text-3xl">{headline}</p>}
      {quote && (
        <figure className="space-y-3">
          <blockquote className="max-w-xl text-lg leading-snug text-pretty">{quote.text}</blockquote>
          <figcaption className="text-sm">
            <span className="block font-semibold">{quote.name}</span>
            {quote.role && <span className="block opacity-80">{quote.role}</span>}
          </figcaption>
        </figure>
      )}
      {highlights.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {highlights.map((highlight) => (
            <li key={highlight} className="rounded-xl border border-current/30 bg-foreground/30 px-3 py-2 text-xs backdrop-blur-sm">
              {highlight}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
