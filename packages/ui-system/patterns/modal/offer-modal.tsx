"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface OfferModalProps {
  title: string;
  description?: string;
  panelTitle: string;
  steps: readonly { title: string; body: string }[];
  plans: readonly { badge?: string; name: string; price: string }[];
  ctaLabel: string;
}

export function OfferModal({ title, description, panelTitle, steps, plans, ctaLabel }: OfferModalProps) {
  const [selected, setSelected] = useState(plans.length - 1);
  return (
    <div className="grid min-h-128 md:grid-cols-2">
      <div className="relative hidden items-center justify-center bg-linear-to-br from-primary/60 via-primary/20 to-accent p-8 md:flex">
        <span className="rounded-3xl border-2 border-foreground bg-background px-8 py-4 text-center font-heading text-4xl font-bold text-foreground shadow-lg">{panelTitle}</span>
      </div>
      <div className="flex flex-col gap-5 p-6 md:p-8">
        <div>
          <h3 className="text-3xl font-bold tracking-tight text-foreground">{title}</h3>
          {description && <p className="mt-2 text-muted-foreground">{description}</p>}
        </div>
        <ol className="flex flex-col">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span className="flex flex-col items-center">
                <span aria-hidden="true" className={`mt-1.5 size-3.5 rounded-sm ${index === 0 ? "bg-primary" : "bg-muted-foreground"}`} />
                {index < steps.length - 1 && <span aria-hidden="true" className="my-1 w-px flex-1 bg-border" />}
              </span>
              <span className="pb-5">
                <span className="block font-medium text-foreground">{step.title}</span>
                <span className="block text-sm text-muted-foreground">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <ul className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Plan">
          {plans.map((plan, index) => (
            <li key={plan.name}>
              <button type="button" role="radio" aria-checked={selected === index} onClick={() => setSelected(index)} className={`flex w-full flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-colors ${selected === index ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "border-border hover:bg-muted"}`}>
                {plan.badge && <Badge variant={selected === index ? "default" : "secondary"}>{plan.badge}</Badge>}
                <span className="font-semibold text-foreground">{plan.name}</span>
                <span className="text-foreground">{plan.price}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button size="lg" className="h-14 rounded-2xl bg-foreground text-base text-background hover:bg-foreground/90">{ctaLabel}</Button>
      </div>
    </div>
  );
}
