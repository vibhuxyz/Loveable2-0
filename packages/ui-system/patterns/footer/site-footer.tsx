"use client";

import {
  ColumnsFooter,
  ContactFooter,
  NewsletterFooter,
  ServiceFooter,
  ShowcaseFooter,
  type FooterModel,
} from "@/components/patterns/footer/footer-variants";

export type FooterVariant = "newsletter" | "columns" | "service" | "showcase" | "contact";

export interface SiteFooterProps extends FooterModel {
  variant: FooterVariant;
}

function VariantView({ variant, model }: { variant: FooterVariant; model: FooterModel }) {
  switch (variant) {
    case "newsletter":
      return <NewsletterFooter model={model} />;
    case "columns":
      return <ColumnsFooter model={model} />;
    case "service":
      return <ServiceFooter model={model} />;
    case "showcase":
      return <ShowcaseFooter model={model} />;
    case "contact":
      return <ContactFooter model={model} />;
    default: {
      const unhandled: never = variant;
      throw new Error(`Unhandled footer variant ${String(unhandled)}`);
    }
  }
}

export function SiteFooter({ variant, ...model }: SiteFooterProps) {
  return (
    <footer data-section="footer.site" data-variant={variant} className="bg-muted text-foreground">
      <div className="mx-auto w-full max-w-screen-xl px-4 py-12 md:px-8 md:py-16">
        <VariantView variant={variant} model={model} />
      </div>
    </footer>
  );
}
