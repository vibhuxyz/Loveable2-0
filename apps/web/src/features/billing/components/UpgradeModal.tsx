import { useState, useEffect, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { PLAN_CATALOG, type UpgradePlanRequest } from "@repo/contracts";
import { formatPlanAmount } from "@/shared/lib";
import { PlanComparison } from "@/shared/plan-comparison";
import { useAuthStore } from "@/stores/authStore";
import { billingApi } from "../api/billingApi";
import { setBalance } from "../hooks/useCredits";

export function UpgradeModal({
  isOpen,
  onClose,
  onOpenAddCredits,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddCredits?: () => void;
}) {
  const setPlan = useAuthStore((s) => s.setPlan);
  const currentPlan = useAuthStore((s) => s.user?.plan ?? "FREE");
  const queryClient = useQueryClient();
  const retry = useRef<{ offer: string; key: string } | null>(null);

  const [isPending, setPending] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClose = useCallback(() => {
    if (isPending) return;
    setSuccessMessage(null);
    setErrorMessage(null);
    onClose();
  }, [isPending, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  async function handleSelectOffer(request: UpgradePlanRequest) {
    setPending(true);
    setErrorMessage(null);
    const offer = JSON.stringify(request);
    try {
      if (retry.current?.offer !== offer) retry.current = { offer, key: crypto.randomUUID() };
      const result = await billingApi.upgradePlan(request, retry.current.key);
      setPlan(result.plan);
      setBalance(queryClient, result.credits);
      retry.current = null;
      const balance = formatPlanAmount(String(request.creditsUsd), "USD");
      setSuccessMessage(`Upgraded to ${PLAN_CATALOG[result.plan].name}. Added ${balance} to your building balance.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Upgrade failed. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md sm:p-6">
      <div role="dialog" aria-modal="true" aria-labelledby="upgrade-title"
        className="relative flex max-h-full w-full max-w-7xl flex-col overflow-hidden rounded-3xl bg-stone-200 py-5 text-stone-950 shadow-2xl">
        <button type="button" onClick={handleClose} disabled={isPending} aria-label="Close"
          className="absolute top-4 right-4 cursor-pointer rounded-full p-2 hover:bg-stone-300 disabled:opacity-40">
          <X className="size-5" />
        </button>
        <h2 id="upgrade-title" className="shrink-0 px-12 pb-4 text-center text-2xl font-semibold tracking-tight">Choose your plan</h2>
        <div className="min-h-0 overflow-y-auto px-4 sm:px-8">
          {successMessage && <p role="status" className="mb-5 text-center text-emerald-900">{successMessage}</p>}
          {errorMessage && <p role="alert" className="mb-5 text-center text-red-800">{errorMessage}</p>}
          <PlanComparison kind="upgrade" currentPlan={currentPlan} isPending={isPending} onSelect={handleSelectOffer} />
          {onOpenAddCredits && (
            <div className="mt-3 text-center">
              <button type="button" disabled={isPending} onClick={() => { handleClose(); onOpenAddCredits(); }}
                className="cursor-pointer text-sm font-medium underline underline-offset-4">
                Add building credits instead
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
