import type {
  HeroCinematicAnimation,
  HeroCinematicSettings,
  HeroCinematicStyle,
} from "../hero/cinematic-hero.settings";
import type { ResolvedSectionAnimation, SectionAnimation } from "./section-shell-settings";
import type { ThemeConfig } from "./theme-config";

export interface ResolvedHeroSettings {
  readonly style: HeroCinematicStyle;
  readonly animation: HeroCinematicAnimation;
}

export function resolveHeroSettings(settings: HeroCinematicSettings, theme: ThemeConfig): ResolvedHeroSettings {
  return {
    style: { ...settings.style, radius: settings.style.radius ?? theme.radius },
    animation: { ...settings.animation, speed: settings.animation.speed ?? theme.motionSpeed },
  };
}

export function resolveSectionAnimation(animation: SectionAnimation, theme: ThemeConfig): ResolvedSectionAnimation {
  return { entrance: animation.entrance, speed: animation.speed ?? theme.motionSpeed };
}
