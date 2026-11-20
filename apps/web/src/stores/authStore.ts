import { create } from "zustand";
import { setToken } from "@/shared/lib/httpClient";
import type { PlanId } from "@repo/contracts";
import type { SessionUser } from "@/features/auth/schemas/authSchemas";

interface AuthState {
  user: SessionUser | null;
  checking: boolean;
  setUser: (user: SessionUser | null) => void;
  setChecking: (checking: boolean) => void;
  setPlan: (plan: PlanId) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  checking: true,
  setUser: (user) => set({ user }),
  setChecking: (checking) => set({ checking }),
  setPlan: (plan) =>
    set((state) => (state.user ? { user: { ...state.user, plan } } : state)),
  signOut: () => {
    setToken(null);
    set({ user: null });
  },
}));
