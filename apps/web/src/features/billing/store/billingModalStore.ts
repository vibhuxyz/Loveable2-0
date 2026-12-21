import { create } from "zustand";

interface BillingModalState {
  isAddCreditsOpen: boolean;
  isUpgradeOpen: boolean;
  openAddCredits: () => void;
  closeAddCredits: () => void;
  openUpgrade: () => void;
  closeUpgrade: () => void;
}

export const useBillingModalStore = create<BillingModalState>((set) => ({
  isAddCreditsOpen: false,
  isUpgradeOpen: false,
  openAddCredits: () =>
    set({
      isAddCreditsOpen: true,
      isUpgradeOpen: false,
    }),
  closeAddCredits: () => set({ isAddCreditsOpen: false }),
  openUpgrade: () =>
    set({
      isUpgradeOpen: true,
      isAddCreditsOpen: false,
    }),
  closeUpgrade: () => set({ isUpgradeOpen: false }),
}));
