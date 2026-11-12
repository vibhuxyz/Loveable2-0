import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { AuthConfig } from "../schema";

export type AuthMode = "sign-in" | "sign-up" | "forgot" | "reset";

const SWITCH_LINKS = {
  "sign-in": { prompt: "Don't have an account?", label: "Create account", href: "/sign-up" },
  "sign-up": { prompt: "Already have an account?", label: "Sign in", href: "/sign-in" },
  forgot: { prompt: "Remembered it?", label: "Back to sign in", href: "/sign-in" },
  reset: { prompt: "All done?", label: "Back to sign in", href: "/sign-in" },
} as const satisfies Record<AuthMode, { prompt: string; label: string; href: string }>;

function Rings() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {["size-160", "size-240", "size-320"].map((size) => (
        <div key={size} className={`absolute left-1/2 top-3/4 ${size} -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/10`} />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-background to-transparent" />
    </div>
  );
}

function CenteredShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-linear-to-b from-primary/25 via-primary/5 to-background p-6">
      <Rings />
      <div className="relative z-10 flex w-full justify-center">{children}</div>
    </main>
  );
}

function ImagePanel({ appearance, children }: { appearance: AuthConfig["appearance"]; children: ReactNode }) {
  return (
    <div className="relative flex min-h-176 items-center justify-center overflow-hidden rounded-3xl bg-linear-to-br from-primary to-foreground p-6">
      {appearance.imageUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={appearance.imageUrl} alt={appearance.imageAlt} className="absolute inset-0 size-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-foreground/40" />
        </>
      )}
      <div className="relative z-10 flex w-full justify-center">{children}</div>
    </div>
  );
}

function BrandPanel({ appearance, mode }: { appearance: AuthConfig["appearance"]; mode: AuthMode }) {
  const switchLink = SWITCH_LINKS[mode];
  return (
    <div className="hidden flex-col justify-between rounded-3xl bg-card p-10 shadow-sm ring-1 ring-border lg:flex">
      <span className="text-lg font-semibold tracking-tight text-foreground">{appearance.brandName}</span>
      <div>
        <p className="font-heading text-5xl font-semibold uppercase leading-tight tracking-tight text-balance text-foreground xl:text-6xl">
          {appearance.headline}
        </p>
        {appearance.tagline && <p className="mt-6 max-w-md text-lg text-muted-foreground">{appearance.tagline}</p>}
      </div>
      <div>
        <p className="text-muted-foreground">{switchLink.prompt}</p>
        <Link href={switchLink.href} className="mt-2 inline-flex items-center gap-2 border-b border-foreground pb-1 font-medium text-foreground">
          {switchLink.label}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </div>
  );
}

export function AuthShell({ appearance, mode, children }: { appearance: AuthConfig["appearance"]; mode: AuthMode; children: ReactNode }) {
  if (appearance.layout === "centered") return <CenteredShell>{children}</CenteredShell>;
  return (
    <main className="min-h-svh bg-muted p-4 lg:p-8">
      <div className="mx-auto grid max-w-screen-2xl gap-6 lg:grid-cols-2">
        <BrandPanel appearance={appearance} mode={mode} />
        <ImagePanel appearance={appearance}>{children}</ImagePanel>
      </div>
    </main>
  );
}
