import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { canUpgradePlan } from "@repo/contracts";
import { useAuthStore } from "@/stores/authStore";
import { CreditsBadge } from "@/features/billing/components/CreditsBadge";
import { useBalance } from "@/features/billing/hooks/useCredits";
import { UpgradeButton } from "@/features/billing/components/UpgradeButton";
import { AddCreditsModal } from "@/features/billing/components/AddCreditsModal";
import { UpgradeModal } from "@/features/billing/components/UpgradeModal";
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
  onAddCredits,
  onUpgrade,
}: {
  homeTabs?: ReactNode;
  project?: ReactNode;
  session?: Session;
  actions?: ReactNode;
  onAddCredits?: () => void;
  onUpgrade?: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const credits = useBalance();
  const canUpgrade = user == null || canUpgradePlan(user.plan);

  const {
    isAddCreditsOpen,
    isUpgradeOpen,
    openAddCredits,
    closeAddCredits,
    openUpgrade,
    closeUpgrade,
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

        {/* Right: Actions, Credits, Upgrade, Profile */}
        <div className="flex shrink-0 items-center gap-2.5 md:gap-3">
          {/* Session spend & token stats */}
          {session && <SessionStats session={session} />}

          {/* Credits balance badge with quick +Add */}
          <CreditsBadge credits={credits} onClick={handleOpenAddCredits}
            className={homeTabs ? "border-transparent bg-transparent px-1 hover:bg-white/30 [&>span]:text-slate-900 [&>span:not(:first-of-type)]:hidden [&>svg]:text-slate-900" : undefined} />

          {!homeTabs && canUpgrade && <UpgradeButton onClick={handleOpenUpgrade} />}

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

    </>
  );
}
