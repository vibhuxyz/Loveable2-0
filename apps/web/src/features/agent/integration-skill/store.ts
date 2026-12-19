import { create } from "zustand";

export interface SelectedIntegration {
  provider: string;
  name: string;
  basePrompt: string;
}

interface IntegrationSkillState {
  selected: SelectedIntegration | null;
  select: (integration: SelectedIntegration) => void;
  clear: () => void;
}

export const useIntegrationSkillStore = create<IntegrationSkillState>((set) => ({
  selected: null,
  select: (integration) => set({ selected: integration }),
  clear: () => set({ selected: null }),
}));
