import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { canUpgradePlan } from "@repo/contracts";
import { useAuthStore } from "@/stores/authStore";
import { CreditsBadge } from "@/features/billing/components/CreditsBadge";
import { useBalance } from "@/features/billing/hooks/useCredits";
import { UpgradeButton } from "@/features/billing/components/UpgradeButton";
import { AddCreditsModal } from "@/features/billing/components/AddCreditsModal";
import { UpgradeModal } from "@/features/billing/components/UpgradeModal";
import { SpecialOfferModal } from "@/features/billing/components/SpecialOfferModal";
import { SessionStats } from "@/features/workspace/components/SessionStats";
import { useBillingModalStore } from "@/features/billing/store/billingModalStore";
import type { Session } from "@/features/agent/schemas/agentSchemas";
import { ProfileMenu } from "./ProfileMenu";
import { BrandMark, BrandName } from "@/shared/components/brand";

function Wordmark() {
  return (
    <Link
      to="/"
      className="flex shrink-0 items-center gap-2 text-foreground transition-opacity hover:opacity-80"
    >
      <BrandMark className="size-7" />
      <span className="text-base text-foreground">
        <BrandName />
      </span>
    </Link>
  );
}

export function AppHeader({
  homeTabs,
  project,
  session,
  actions,
  searchQuery,
  onSearchChange,
  onNewProject,
  onAddCredits,
  onUpgrade,
}: {
  homeTabs?: ReactNode;
  project?: ReactNode;
  session?: Session;
  actions?: ReactNode;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onNewProject?: () => void;
  onAddCredits?: () => void;
  onUpgrade?: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const credits = useBalance();
  const canUpgrade = user == null || canUpgradePlan(user.plan);

  const {
    isAddCreditsOpen,
    isUpgradeOpen,
    isSpecialOfferOpen,
    openAddCredits,
    closeAddCredits,
    openUpgrade,
    closeUpgrade,
    closeSpecialOffer,
  } = useBillingModalStore();

  const handleOpenAddCredits = () => {
    if (onAddCredits) {
      onAddCredits();
    } else {
      openAddCredits();
    }
  };

  const handleOpenUpgrade = () => {
    if (onUpgrade) {
      onUpgrade();
    } else {
      openUpgrade();
    }
  };

  return (
    <>
      <header className="relative flex h-16 shrink-0 items-center justify-between border-b border-border-soft bg-background px-4">
        {/* Left: Wordmark & optional project context */}
        {homeTabs ?? <div className="flex items-center gap-3">
          <Wordmark />
          {!project && (
            <>
              <Link to="/sections" className="text-xs font-medium text-muted hover:text-foreground">
                Sections
              </Link>
              <Link to="/ops" className="text-xs font-medium text-muted hover:text-foreground">
                Ops
              </Link>
            </>
          )}
          {project}
        </div>}

        {!homeTabs && !project && (
          <div className="mx-4 hidden min-w-0 max-w-md flex-1 items-center justify-between rounded-xl border border-border/80 bg-surface/90 px-3.5 py-2 text-xs text-muted shadow-xs transition-colors focus-within:border-border lg:flex">
            <div className="flex flex-1 items-center gap-2.5">
              <Search className="size-4 shrink-0 text-muted" />
              <input
                type="text"
                value={searchQuery ?? ""}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Search projects, templates, docs…"
                className="w-full bg-transparent text-xs text-foreground placeholder-muted outline-none"
              />
            </div>
            <kbd className="rounded border border-border/80 bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-muted">
              ⌘K
            </kbd>
          </div>
        )}

        {/* Right: Actions, Credits, Upgrade, Profile */}
        <div className="flex shrink-0 items-center gap-2.5 md:gap-3">
          {/* Session spend & token stats */}
          {session && <SessionStats session={session} />}

          {/* Credits balance badge with quick +Add */}
          <CreditsBadge credits={credits} onClick={handleOpenAddCredits}
            className={homeTabs ? "border-transparent bg-transparent px-1 hover:bg-white/30 [&>span]:text-slate-900 [&>span:not(:first-of-type)]:hidden [&>svg]:text-slate-900" : undefined} />

          {!homeTabs && canUpgrade && <UpgradeButton onClick={handleOpenUpgrade} />}

          {/* New Project CTA for dashboard */}
          {onNewProject && (
            <button
              type="button"
              onClick={onNewProject}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-lime px-3.5 py-2 text-xs font-bold text-black shadow-xs transition-all hover:bg-lime/90"
            >
              <Plus className="size-3.5 stroke-2" />
              <span>New Project</span>
            </button>
          )}

          {actions}

          <ProfileMenu onAddCredits={handleOpenAddCredits} />
        </div>
      </header>

      <AddCreditsModal
        isOpen={isAddCreditsOpen}
        currentCredits={credits}
        onClose={closeAddCredits}
        onOpenUpgrade={openUpgrade}
      />

      <UpgradeModal
        isOpen={isUpgradeOpen}
        onClose={closeUpgrade}
        onOpenAddCredits={openAddCredits}
      />

      <SpecialOfferModal
        isOpen={isSpecialOfferOpen}
        onClose={closeSpecialOffer}
        onClaim={closeSpecialOffer}
      />
    </>
  );
}
