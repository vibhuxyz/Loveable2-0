import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Coins, Crown, Plus } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { useAuthStore } from "@/stores/authStore";
import { PLAN_CATALOG, canUpgradePlan } from "@repo/contracts";
import { useBalance } from "@/features/billing/hooks/useCredits";
import { useProjects } from "@/features/projects/hooks/useProjects";
import { formatCreditsToDollars } from "@/features/billing/schemas/billingSchemas";
import { BrandMark, BrandName } from "@/shared/components/brand";

import { CONSOLE_TABS, type ConsoleTab } from "../navigation";

export function ProjectConsoleSidebar({
  projectName,
  activeTab,
  projectId,
  onOpenUpgrade,
  onOpenAddCredits,
}: {
  projectName: string;
  activeTab: ConsoleTab;
  projectId: string;
  onOpenUpgrade?: () => void;
  onOpenAddCredits?: () => void;
}) {
  const [isProjectsOpen, setIsProjectsOpen] = useState(false);
  const user = useAuthStore((s) => s.user);
  const plan = user?.plan ?? "FREE";
  const credits = useBalance();
  const { data: projects = [] } = useProjects();

  return (
    <aside className="relative flex h-dvh w-60 shrink-0 flex-col border-r border-border/80 bg-console-chrome text-muted select-none">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center border-b border-border/60 px-5">
        <Link to="/" className="flex items-center gap-2.5 text-foreground hover:opacity-90">
          <BrandMark className="size-7" />
          <span className="text-base text-console-label">
            <BrandName />
          </span>
        </Link>
      </div>

      {/* Project selector dropdown button */}
      <div className="relative border-b border-border/40 p-3">
        <button
          type="button"
          onClick={() => setIsProjectsOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-xl border border-border/70 bg-console-inset p-2 text-left text-xs transition-colors hover:border-border hover:bg-console-selected"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-6 shrink-0 place-items-center rounded-lg bg-lime/15 font-mono text-xs font-black text-lime">
              {projectName.charAt(0).toUpperCase()}
            </div>
            <span className="truncate font-semibold text-foreground">
              {projectName}
            </span>
          </div>
          <ChevronDown className="size-3.5 shrink-0 text-muted" />
        </button>

        {isProjectsOpen && (
          <div className="absolute top-full left-3 z-50 mt-1 w-54 rounded-xl border border-border bg-console-inset p-1.5 shadow-xl">
            <div className="max-h-48 space-y-0.5 overflow-y-auto">
              {projects.map((p) => (
                <Link
                  key={p.id}
                  to="/p/$projectId"
                  params={{ projectId: p.id }}
                  search={{ view: "console" }}
                  onClick={() => setIsProjectsOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-surface-2"
                >
                  <span className="truncate">{p.name}</span>
                </Link>
              ))}
            </div>
            <div className="mt-1 border-t border-border/60 pt-1">
              <Link
                to="/"
                onClick={() => setIsProjectsOpen(false)}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-lime hover:bg-surface-2"
              >
                <Plus className="size-3" />
                <span>All Projects / New</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Navigation list */}
      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        <div className="space-y-1">
          {CONSOLE_TABS.map((item) => {
            const Icon = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <Link
                key={item.id}
                to="/p/$projectId"
                params={{ projectId }}
                search={{ view: item.id }}
                aria-current={isSelected ? "page" : undefined}
                activeOptions={{ exact: true }}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl p-3 text-sm font-medium transition-colors",
                  isSelected
                    ? "bg-console-selected text-console-label"
                    : "text-muted hover:bg-surface-2 hover:text-foreground",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={cn("size-4", isSelected ? "text-lime" : "text-muted")} />
                  <span>{item.label}</span>
                </div>
              </Link>
            );
          })}
        </div>

      </div>

      {/* Bottom Real User Plan & Credits Card */}
      <div className="border-t border-border/60 p-3">
        <div className="rounded-2xl border border-border/80 bg-console-inset p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Crown className="size-4 text-lime" />
              <span className="text-xs font-bold text-foreground">{PLAN_CATALOG[plan].name} Plan</span>
            </div>
            <div className="flex items-center gap-1 font-mono text-[11px] text-emerald-400">
              <Coins className="size-3 text-amber-400" />
              <span>{formatCreditsToDollars(credits)}</span>
            </div>
          </div>
          <p className="mt-1.5 text-[10px] text-muted">Available AI balance</p>
          <button
            type="button"
            onClick={canUpgradePlan(plan) ? onOpenUpgrade : (onOpenAddCredits ?? onOpenUpgrade)}
            className="mt-3 w-full rounded-xl border border-border/90 bg-surface-2 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-surface-3"
          >
            {canUpgradePlan(plan) ? "Upgrade to Standard" : "+ Add Credits"}
          </button>
        </div>
      </div>
    </aside>
  );
}
