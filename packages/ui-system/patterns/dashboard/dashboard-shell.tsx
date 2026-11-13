"use client";

import { AREA_CLASS, BlockView } from "@/components/patterns/dashboard/blocks/block-view";
import { Inverted, PageHeader, Sidebar, TopBar, type NavItem, type ShellHeader, type ShellUser } from "@/components/patterns/dashboard/shell-chrome";
import type { DashboardBlock } from "@/components/patterns/dashboard/types";
import type { MediaImage } from "@/components/patterns/shared/media";

export type DashboardVariant = "sidebar-dark" | "topbar-dark" | "sidebar-light";

export interface DashboardShellProps {
  variant: DashboardVariant;
  brand: { name: string; logoSrc?: string };
  nav: readonly NavItem[];
  user: ShellUser;
  search?: { placeholder: string };
  header: ShellHeader;
  promo?: { badge?: string; title: string; image?: MediaImage };
  blocks: readonly DashboardBlock[];
}

function BlockGrid({ blocks }: { blocks: readonly DashboardBlock[] }) {
  return (
    <div className="grid gap-4 px-6 pb-8 lg:grid-cols-3">
      {blocks.map((block, index) => (
        <div key={`${block.kind}-${index}`} className={AREA_CLASS[block.area ?? "full"]}>
          <BlockView block={block} />
        </div>
      ))}
    </div>
  );
}

function TopbarLayout(props: DashboardShellProps) {
  const chips = props.blocks.filter((block) => block.kind === "chips");
  const rest = props.blocks.filter((block) => block.kind !== "chips");
  return (
    <div className="bg-muted p-3 md:p-4">
      <Inverted className="overflow-hidden rounded-3xl">
        <TopBar brand={props.brand} nav={props.nav} user={props.user} />
        <PageHeader header={props.header} />
        {chips.length > 0 && (
          <div className="px-6 pb-6">
            {chips.map((block, index) => (
              <BlockView key={index} block={block} />
            ))}
          </div>
        )}
      </Inverted>
      <div className="pt-4">
        <BlockGrid blocks={rest} />
      </div>
    </div>
  );
}

function SidebarLayout(props: DashboardShellProps & { isLight: boolean }) {
  const body = (
    <div className="flex min-h-svh">
      <Sidebar brand={props.brand} nav={props.nav} user={props.user} promo={props.promo} />
      <main className="min-w-0 flex-1 bg-background py-6 text-foreground">
        <PageHeader header={props.header} search={props.search} />
        <BlockGrid blocks={props.blocks} />
      </main>
    </div>
  );
  return props.isLight ? <div className="bg-muted p-3 md:p-4">{body}</div> : <Inverted>{body}</Inverted>;
}

export function DashboardShell(props: DashboardShellProps) {
  return (
    <section data-section="dashboard.shell" data-variant={props.variant}>
      {props.variant === "topbar-dark" ? <TopbarLayout {...props} /> : <SidebarLayout {...props} isLight={props.variant === "sidebar-light"} />}
    </section>
  );
}
