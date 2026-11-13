"use client";

import { Apple, Facebook, Headset, Instagram, Linkedin, Mail, MessageSquare, Phone, Play, Twitter, Youtube, MapPin, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterColumn {
  title: string;
  links: readonly FooterLink[];
}

export interface FooterSocial {
  kind: "facebook" | "instagram" | "youtube" | "linkedin" | "twitter" | "x";
  label: string;
  href: string;
}

export interface FooterApp {
  store: "app-store" | "google-play";
  href: string;
}

const SOCIAL_ICONS = { facebook: Facebook, instagram: Instagram, youtube: Youtube, linkedin: Linkedin, twitter: Twitter } as const;
const SERVICE_ICON_MAP = { chat: MessageSquare, phone: Phone, mail: Mail, pin: MapPin } as const satisfies Record<string, LucideIcon>;
const CONTACT_ICON_MAP = { email: Mail, phone: Phone, help: Headset } as const satisfies Record<string, LucideIcon>;
const DEFAULT_HOME_HREF = "#";

function XMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current">
      <path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
    </svg>
  );
}

export function SocialLinks({ items, isRound = true }: { items: readonly FooterSocial[]; isRound?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-3">
      {items.map((item) => {
        const Icon = item.kind === "x" ? null : SOCIAL_ICONS[item.kind];
        return (
          <li key={item.kind + item.href}>
            <Button asChild variant="outline" size="icon" className={`size-10 bg-transparent text-current ${isRound ? "rounded-full" : "rounded-lg"}`}>
              <a href={item.href} aria-label={item.label}>{Icon ? <Icon aria-hidden="true" /> : <XMark />}</a>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

export function AppBadges({ items }: { items: readonly FooterApp[] }) {
  return (
    <ul className="flex flex-wrap gap-3">
      {items.map((app) => (
        <li key={app.store}>
          <Button asChild className="h-12 gap-3 rounded-xl bg-foreground px-4 text-background hover:bg-foreground/90">
            <a href={app.href}>
              {app.store === "app-store" ? <Apple aria-hidden="true" className="size-6" /> : <Play aria-hidden="true" className="size-6" />}
              <span className="flex flex-col items-start leading-tight">
                <span className="text-xs font-normal opacity-80">{app.store === "app-store" ? "Download on the" : "Get it on"}</span>
                <span className="text-sm font-semibold">{app.store === "app-store" ? "App Store" : "Google Play"}</span>
              </span>
            </a>
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function LinkColumns({ columns }: { columns: readonly FooterColumn[] }) {
  return (
    <>
      {columns.map((column) => (
        <nav key={column.title} aria-label={column.title}>
          <h3 className="text-base font-semibold">{column.title}</h3>
          <ul className="mt-4 flex flex-col gap-2.5">
            {column.links.map((link) => (
              <li key={link.href + link.label}>
                <a href={link.href} className="text-sm opacity-70 transition-opacity hover:opacity-100">{link.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </>
  );
}

export function BrandBlock({ brand }: { brand: { name: string; href?: string; logoSrc?: string; description?: string } }) {
  return (
    <div className="flex max-w-xs flex-col gap-4">
      <a href={brand.href ?? DEFAULT_HOME_HREF} className="flex items-center gap-3 text-2xl font-bold tracking-tight">
        {brand.logoSrc ? <img src={brand.logoSrc} alt="" className="size-10 rounded-full object-cover" /> : <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">{brand.name.slice(0, 1).toUpperCase()}</span>}
        {brand.name}
      </a>
      {brand.description && <p className="text-sm opacity-70">{brand.description}</p>}
    </div>
  );
}

export function NewsletterForm({ title, body, placeholder, buttonLabel, consentLabel }: { title: string; body: string; placeholder: string; buttonLabel: string; consentLabel?: string }) {
  const id = useId();
  const [email, setEmail] = useState("");
  return (
    <form onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-4">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="text-sm opacity-70">{body}</p>
      <div className="flex overflow-hidden rounded-full bg-background text-foreground">
        <Label htmlFor={id} className="sr-only">{placeholder}</Label>
        <Input id={id} type="email" value={email} placeholder={placeholder} onChange={(event) => setEmail(event.target.value)} className="h-11 flex-1 rounded-none border-0 bg-transparent px-4 shadow-none focus-visible:ring-0" />
        <Button type="submit" disabled={email.trim().length === 0} className="h-11 rounded-none rounded-r-full bg-foreground px-5 text-background hover:bg-foreground/90 disabled:opacity-60">{buttonLabel}</Button>
      </div>
      {consentLabel && (
        <label className="flex items-center gap-2 text-xs opacity-80">
          <input type="checkbox" className="size-4 accent-primary" />
          {consentLabel}
        </label>
      )}
    </form>
  );
}

export function ServiceStrip({ items }: { items: readonly { icon: keyof typeof SERVICE_ICON_MAP; title: string; value: string; href?: string }[] }) {
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {items.map((item) => {
        const Icon = SERVICE_ICON_MAP[item.icon];
        return (
          <li key={item.title} className="flex items-start gap-4 md:border-r md:border-border md:last:border-r-0">
            <Icon aria-hidden="true" className="mt-0.5 size-6" />
            <div>
              <p className="font-semibold">{item.title}</p>
              {item.href ? <a href={item.href} className="text-sm underline underline-offset-4 opacity-80">{item.value}</a> : <p className="text-sm opacity-80">{item.value}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ContactList({ items }: { items: readonly { kind: keyof typeof CONTACT_ICON_MAP; label: string; value: string }[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {items.map((item) => {
        const Icon = CONTACT_ICON_MAP[item.kind];
        return (
          <li key={item.label} className="flex items-center gap-4">
            <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon className="size-5" /></span>
            <span>
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="block text-sm opacity-70">{item.value}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function LegalRow({ copyright, links }: { copyright: string; links: readonly FooterLink[] }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 text-sm opacity-80">
      <p>{copyright}</p>
      {links.length > 0 && (
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {links.map((link) => (
            <li key={link.href + link.label}>
              <a href={link.href} className="transition-opacity hover:opacity-100">{link.label}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
