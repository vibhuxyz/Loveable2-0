"use client";

import { Button } from "@/components/ui/button";
import {
  AppBadges,
  BrandBlock,
  ContactList,
  LegalRow,
  LinkColumns,
  NewsletterForm,
  ServiceStrip,
  SocialLinks,
  type FooterApp,
  type FooterColumn,
  type FooterLink,
  type FooterSocial,
} from "@/components/patterns/footer/footer-parts";
import { Media, type MediaImage } from "@/components/patterns/shared/media";

export interface FooterModel {
  brand: { name: string; href?: string; logoSrc?: string; description?: string };
  columns: readonly FooterColumn[];
  newsletter?: { title: string; body: string; placeholder: string; buttonLabel: string; consentLabel?: string };
  service?: readonly { icon: "chat" | "phone" | "mail" | "pin"; title: string; value: string; href?: string }[];
  about?: { title: string; body: string; readMore?: FooterLink };
  social?: readonly FooterSocial[];
  payments?: readonly string[];
  currency?: string;
  contact?: readonly { kind: "email" | "phone" | "help"; label: string; value: string }[];
  appPromo?: { title: string; body: string; image?: MediaImage };
  apps?: readonly FooterApp[];
  showcase?: { heading: string; body?: string; items: readonly { label: string; href: string; image: MediaImage }[] };
  wordmark?: string;
  legal: { copyright: string; links: readonly FooterLink[] };
}

const WORDMARK_SIZE = "clamp(6rem, 30vw, 30rem)";

export function NewsletterFooter({ model }: { model: FooterModel }) {
  return (
    <div className="flex flex-col gap-10">
      <div className="grid gap-10 md:grid-cols-4">
        <LinkColumns columns={model.columns.slice(0, 3)} />
        {model.newsletter && <NewsletterForm {...model.newsletter} />}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          {model.currency && <span className="text-sm">{model.currency}</span>}
          {model.social && <SocialLinks items={model.social} isRound={false} />}
        </div>
        {model.payments && (
          <ul className="flex flex-wrap gap-2" aria-label="Accepted payments">
            {model.payments.map((payment) => (
              <li key={payment} className="rounded-md bg-background px-3 py-1.5 text-xs font-bold tracking-wide text-foreground">{payment}</li>
            ))}
          </ul>
        )}
      </div>
      {model.wordmark && (
        <p aria-hidden="true" className="select-none font-heading font-bold uppercase leading-none tracking-tighter text-foreground/85" style={{ fontSize: WORDMARK_SIZE }}>{model.wordmark}</p>
      )}
      <LegalRow {...model.legal} />
    </div>
  );
}

export function ColumnsFooter({ model }: { model: FooterModel }) {
  return (
    <div className="flex flex-col gap-12">
      <div className="grid gap-10 lg:grid-cols-6">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <BrandBlock brand={model.brand} />
          {model.social && <SocialLinks items={model.social} />}
          {model.apps && <AppBadges items={model.apps} />}
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-4">
          <LinkColumns columns={model.columns} />
        </div>
      </div>
      <div className="border-t border-border pt-6">
        <LegalRow {...model.legal} />
      </div>
    </div>
  );
}

export function ServiceFooter({ model }: { model: FooterModel }) {
  return (
    <div className="flex flex-col gap-12">
      {model.service && <ServiceStrip items={model.service} />}
      <div className="grid gap-10 md:grid-cols-4">
        <LinkColumns columns={model.columns.slice(0, 3)} />
        {model.about && (
          <div>
            <h3 className="text-base font-semibold">{model.about.title}</h3>
            <p className="mt-4 text-sm opacity-70">{model.about.body}</p>
            {model.about.readMore && (
              <Button asChild variant="link" className="mt-4 h-auto border-b-2 border-foreground p-0 font-semibold text-current">
                <a href={model.about.readMore.href}>{model.about.readMore.label}</a>
              </Button>
            )}
          </div>
        )}
      </div>
      {model.social && (
        <div className="flex justify-end">
          <SocialLinks items={model.social} />
        </div>
      )}
      <p className="text-center text-sm">{model.legal.copyright}</p>
    </div>
  );
}

export function ShowcaseFooter({ model }: { model: FooterModel }) {
  const { showcase } = model;
  return (
    <div className="flex flex-col gap-12">
      {showcase && (
        <div className="text-center">
          <h2 className="font-heading text-5xl font-bold uppercase tracking-tight md:text-7xl">{showcase.heading}</h2>
          {showcase.body && <p className="mx-auto mt-4 max-w-2xl">{showcase.body}</p>}
          <ul className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 md:grid-cols-8">
            {showcase.items.map((item) => (
              <li key={item.label}>
                <a href={item.href} className="group flex flex-col items-center gap-2 text-center text-xs font-medium">
                  <span className="relative block size-16 overflow-hidden"><Media image={item.image} fill /></span>
                  <span className="transition-opacity group-hover:opacity-70">{item.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="border-t border-border pt-6">
        <LegalRow {...model.legal} />
      </div>
    </div>
  );
}

export function ContactFooter({ model }: { model: FooterModel }) {
  return (
    <div className="flex flex-col gap-12">
      {model.appPromo && (
        <div className="relative flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-3xl bg-success/10 p-8">
          <div className="max-w-md">
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{model.appPromo.title}</h2>
            <p className="mt-2 text-sm opacity-80">{model.appPromo.body}</p>
            {model.apps && <div className="mt-6"><AppBadges items={model.apps} /></div>}
          </div>
          {model.appPromo.image && <div className="relative hidden h-40 w-56 md:block"><Media image={model.appPromo.image} fill /></div>}
        </div>
      )}
      <div className="grid gap-10 md:grid-cols-4">
        <div className="flex flex-col gap-6">
          <BrandBlock brand={model.brand} />
          {model.social && <SocialLinks items={model.social} />}
        </div>
        <LinkColumns columns={model.columns.slice(0, 2)} />
        {model.contact && (
          <div>
            <h3 className="mb-4 text-base font-semibold">Contact Us</h3>
            <ContactList items={model.contact} />
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-6 border-t border-border pt-6">
        <LegalRow {...model.legal} />
        {model.apps && !model.appPromo && <AppBadges items={model.apps} />}
      </div>
    </div>
  );
}
