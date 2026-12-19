import type { ComponentProps, ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";

export interface AuthCardProps {
  variant?: "centered" | "framed";
  eyebrow?: string;
  heading: string;
  description?: string;
  providers?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

function Divider() {
  return (
    <div role="separator" className="flex items-center gap-4 text-xs font-medium tracking-widest text-muted-foreground uppercase">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function AuthCard({ variant = "centered", eyebrow, heading, description, providers, footer, children }: AuthCardProps) {
  const isFramed = variant === "framed";
  const providerBlock = providers && <div className={cn("grid gap-3", isFramed && "sm:grid-cols-2")}>{providers}</div>;
  return (
    <section
      className={cn(
        "relative mx-auto w-full max-w-md",
        isFramed && "isolate overflow-hidden rounded-3xl border border-border bg-card p-8 text-card-foreground shadow-2xl md:p-10",
      )}
    >
      {isFramed && <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-br from-primary/20 via-transparent to-accent/25" />}
      <header className={cn("mb-8 space-y-3", !isFramed && "text-center")}>
        {eyebrow && <p className="text-sm text-muted-foreground">{eyebrow}</p>}
        <h1 className={cn("font-heading font-semibold tracking-tight text-balance text-foreground", isFramed ? "text-3xl" : "text-4xl md:text-5xl")}>{heading}</h1>
        {description && <p className="text-base text-muted-foreground">{description}</p>}
      </header>
      <div className="space-y-6">
        {isFramed && providerBlock}
        {isFramed && providers && <Divider />}
        {children}
        {!isFramed && providers && <Divider />}
        {!isFramed && providerBlock}
        {footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
      </div>
    </section>
  );
}

const GOOGLE_PATH =
  "M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z";
const GITHUB_PATH =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.921.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

const MARK_PATHS = { google: GOOGLE_PATH, github: GITHUB_PATH } as const;

export interface ProviderButtonProps extends ComponentProps<"a"> {
  provider: keyof typeof MARK_PATHS;
  appearance?: "plain" | "chunky";
}

const APPEARANCE_CLASS = {
  plain:
    "inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border bg-background text-base font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  chunky: cn(buttonVariants({ variant: "chunky-outline", size: "xl" }), "w-full gap-3"),
} as const;

export function ProviderButton({ provider, appearance = "plain", className, children, ...props }: ProviderButtonProps) {
  return (
    <a className={cn(APPEARANCE_CLASS[appearance], className)} {...props}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 fill-current">
        <path d={MARK_PATHS[provider]} />
      </svg>
      {children}
    </a>
  );
}
