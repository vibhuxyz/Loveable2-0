export type DesignSkillId =
  | "art-direction"
  | "button-design"
  | "layout-composition"
  | "form-design"
  | "motion-design"
  | "creative-interactions"
  | "visual-assets"
  | "visual-quality-review";

export interface SkillSignals {
  readonly isUiTask: boolean;
  readonly hasSections: boolean;
  readonly hasForm: boolean;
  readonly hasMotion: boolean;
  readonly hasInteraction: boolean;
  readonly hasImages: boolean;
  readonly isRepair: boolean;
}

export interface LoadedSkill {
  readonly id: DesignSkillId;
  readonly body: string;
}

export interface SkillsBlock {
  readonly text: string;
  readonly included: readonly DesignSkillId[];
  readonly cut: readonly { readonly id: DesignSkillId; readonly reason: string }[];
}
