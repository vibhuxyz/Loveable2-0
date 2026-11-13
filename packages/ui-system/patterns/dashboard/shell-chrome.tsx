"use client";

import { Bell, ChevronDown, Mail, Search } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { STATUS_TONE_CLASS } from "@/components/patterns/dashboard/tones";
import type { Status } from "@/components/patterns/dashboard/types";
import { Media, type MediaImage } from "@/components/patterns/shared/media";
import { TONE_APPLY, TONE_CAPTURE } from "@/components/patterns/page/section-tones";

export interface NavItem {
  label: string;
  href: string;
  isActive?: boolean;
  badge?: string;
  children?: readonly { label: string; href: string; count?: string }[];
}

export interface ShellUser {
  name: string;
  avatarSrc?: string;
}

export interface ShellHeader {
  title: string;
  subtitle?: string;
  status?: Status;
  breadcrumbs?: readonly string[];
  actions: readonly { label: string; href: string; kind: "primary" | "secondary" }[];
}

export function Inverted({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div style={TONE_CAPTURE.inverted as CSSProperties} className={className}>
      <div style={TONE_APPLY as CSSProperties} className="bg-background text-foreground">
        {children}
      </div>
    </div>
  );
}

export function UserAvatar({ user, size = "size-10" }: { user: ShellUser; size?: string }) {
  if (user.avatarSrc) return <img src={user.avatarSrc} alt={user.name} className={`${size} rounded-full object-cover`} />;
  return <span role="img" aria-label={user.name} className={`${size} flex items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground`}>{user.name.slice(0, 1).toUpperCase()}</span>;
}

function Brand({ name, logoSrc }: { name: string; logoSrc?: string }) {
  return (
    <span className="flex items-center gap-3 text-lg font-semibold tracking-tight">
      {logoSrc ? <img src={logoSrc} alt="" className="size-9 rounded-xl object-cover" /> : <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">{name.slice(0, 1).toUpperCase()}</span>}
      {name}
    </span>
  );
}

export function Sidebar({ brand, nav, user, promo }: { brand: { name: string; logoSrc?: string }; nav: readonly NavItem[]; user: ShellUser; promo?: { badge?: string; title: string; image?: MediaImage } }) {
  return (
    <aside aria-label="Sidebar" className={`hidden w-72 shrink-0 flex-col gap-6 p-5 lg:flex bg-card`}>
      <Brand {...brand} />
      <nav aria-label="Primary" className="flex flex-col gap-1">
        {nav.map((item) => (
          <div key={item.href + item.label}>
            <a href={item.href} aria-current={item.isActive ? "page" : undefined} className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${item.isActive ? "bg-muted text-foreground shadow-sm" : "text-muted-foreground hover:bg-muted/60"}`}>
              {item.label}
              {item.badge ? <span className="rounded-full bg-primary/15 px-2 text-xs text-primary">{item.badge}</span> : item.children ? <ChevronDown aria-hidden="true" className="size-4" /> : null}
            </a>
            {item.children && (
              <ul className="mt-1 flex flex-col gap-0.5 pl-4">
                {item.children.map((child) => (
                  <li key={child.href + child.label}>
                    <a href={child.href} className="flex items-center justify-between rounded-lg px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {child.label}
                      {child.count && <span className="rounded-lg bg-muted px-2 py-0.5 text-xs">{child.count}</span>}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </nav>
      {promo && (
        <div className="mt-auto rounded-3xl bg-background p-4 text-center shadow-sm">
          {promo.badge && <span className="rounded-full bg-warning/20 px-2 py-0.5 text-xs font-semibold text-warning-foreground">{promo.badge}</span>}
          <p className="mt-2 font-semibold text-foreground">{promo.title}</p>
          {promo.image && <div className="relative mt-3 aspect-square overflow-hidden rounded-2xl"><Media image={promo.image} fill /></div>}
        </div>
      )}
      <div className={`flex items-center gap-3 ${promo ? "" : "mt-auto"}`}>
        <UserAvatar user={user} />
        <span className="text-sm font-medium text-foreground">{user.name}</span>
      </div>
    </aside>
  );
}

export function TopBar({ brand, nav, user }: { brand: { name: string; logoSrc?: string }; nav: readonly NavItem[]; user: ShellUser }) {
  return (
    <div className="flex items-center gap-6 px-6 py-5">
      <Brand {...brand} />
      <nav aria-label="Primary" className="mx-auto hidden md:block">
        <ul className="flex items-center gap-1">
          {nav.map((item) => (
            <li key={item.href + item.label}>
              <a href={item.href} aria-current={item.isActive ? "page" : undefined} className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${item.isActive ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:text-foreground"}`}>{item.label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto flex items-center gap-2">
        {([[Search, "Search"], [Mail, "Messages"], [Bell, "Notifications"]] as const).map(([Icon, label]) => (
          <Button key={label} variant="outline" size="icon" aria-label={label} className="size-10 rounded-full border-border bg-transparent"><Icon aria-hidden="true" /></Button>
        ))}
        <UserAvatar user={user} />
      </div>
    </div>
  );
}

export function PageHeader({ header, search }: { header: ShellHeader; search?: { placeholder: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-6 pb-6">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{header.title}</h1>
          {header.status && <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_TONE_CLASS[header.status.tone]}`}>{header.status.label}</span>}
        </div>
        {header.subtitle && <p className="mt-1 text-muted-foreground">{header.subtitle}</p>}
        {header.breadcrumbs && <p className="mt-3 text-sm text-muted-foreground">{header.breadcrumbs.join(" › ")}</p>}
      </div>
      <div className="flex items-center gap-3">
        {search && (
          <div className="relative hidden w-72 md:block">
            <Label htmlFor="dashboard-search" className="sr-only">{search.placeholder}</Label>
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="dashboard-search" type="search" placeholder={search.placeholder} className="h-11 rounded-xl bg-card pl-11" />
          </div>
        )}
        {header.actions.map((action) => (
          <Button key={action.label} asChild variant={action.kind === "primary" ? "default" : "outline"} size="lg" className="rounded-xl">
            <a href={action.href}>{action.label}</a>
          </Button>
        ))}
      </div>
    </div>
  );
}
