"use client";

import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ActivityBlock, CardsBlock, ChipsBlock, PromptBlock } from "@/components/patterns/dashboard/types";
import { STATUS_DOT_CLASS, STATUS_TONE_CLASS } from "@/components/patterns/dashboard/tones";
import { Media } from "@/components/patterns/shared/media";

const COLUMNS_CLASS = { "2": "sm:grid-cols-2", "3": "sm:grid-cols-2 xl:grid-cols-3", "4": "sm:grid-cols-2 xl:grid-cols-4" } as const;

export function CardsView({ block }: { block: CardsBlock }) {
  return (
    <ul className={`grid gap-4 ${COLUMNS_CLASS[block.columns ?? "3"]}`}>
      {block.items.map((item) => (
        <li key={item.title}>
          <Card className="h-full gap-4 rounded-3xl p-4">
            {item.image && (
              <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-muted">
                <Media image={item.image} fill />
              </div>
            )}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-semibold text-foreground">{item.title}</h3>
                {item.subtitle && <p className="text-xs text-muted-foreground">{item.subtitle}</p>}
              </div>
              {item.status && <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_TONE_CLASS[item.status.tone]}`}>{item.status.label}</span>}
            </div>
            {item.facts.length > 0 && (
              <dl className="grid grid-cols-2 gap-2">
                {item.facts.map((fact) => (
                  <div key={fact.label} className="rounded-xl bg-muted/60 p-3">
                    <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                    <dd className="font-semibold text-foreground">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {item.action && (
              <Button asChild variant="outline" className="mt-auto rounded-xl">
                <a href={item.action.href}>{item.action.label}<ArrowUpRight aria-hidden="true" /></a>
              </Button>
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function ActivityView({ block }: { block: ActivityBlock }) {
  return (
    <Card className="gap-4 rounded-3xl p-5">
      <h3 className="text-lg font-semibold text-foreground">{block.title}</h3>
      <ol className="flex flex-col gap-4">
        {block.items.map((item) => (
          <li key={item.title + (item.meta ?? "")} className="flex flex-col gap-0.5">
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-medium text-foreground">{item.title}</span>
              {item.meta && <span className="text-xs text-muted-foreground">{item.meta}</span>}
            </p>
            {item.body && <p className="text-sm text-muted-foreground">{item.body}</p>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function ChipsView({ block }: { block: ChipsBlock }) {
  const [active, setActive] = useState(() => Math.max(0, block.items.findIndex((item) => item.isActive)));
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Filters">
      {block.items.map((item, index) => (
        <li key={item.label}>
          <button type="button" aria-pressed={active === index} onClick={() => setActive(index)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${active === index ? "bg-background text-foreground" : "bg-foreground/10 text-current hover:bg-foreground/20"}`}>
            {item.tone && <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_DOT_CLASS[item.tone]}`} />}
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function PromptView({ block }: { block: PromptBlock }) {
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-3xl font-semibold tracking-tight text-foreground">{block.heading}</h2>
      <Tabs defaultValue={block.tabs[0]}>
        <TabsList className="h-auto gap-1 bg-muted p-1">
          {block.tabs.map((tab) => (
            <TabsTrigger key={tab} value={tab} className="px-4 py-2">{tab}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Card className="gap-4 rounded-2xl p-4">
        <label className="sr-only" htmlFor="dashboard-prompt">{block.heading}</label>
        <textarea id="dashboard-prompt" rows={3} placeholder={block.placeholder} className="w-full resize-none bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground" />
        <div className="flex items-center justify-between">
          <div className="flex gap-4 text-sm text-muted-foreground">
            {block.actions.map((action) => (
              <span key={action}>{action}</span>
            ))}
          </div>
          <Button size="icon" aria-label="Send" className="size-9 rounded-full"><ArrowUpRight aria-hidden="true" /></Button>
        </div>
      </Card>
    </section>
  );
}
