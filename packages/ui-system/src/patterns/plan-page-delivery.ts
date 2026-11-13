import { PATTERNS_TARGET_DIR, planPatternDelivery } from "./plan-delivery";
import type { PatternDelivery } from "./types";

export const PAGE_RENDERER_FILES = [
  "page/app-config.ts",
  "page/content/carousel.ts",
  "page/content/commerce.ts",
  "page/content/editorial.ts",
  "page/content/dashboard.ts",
  "page/content/categories.ts",
  "page/content/footer.ts",
  "page/content/layout.ts",
  "page/content/modal.ts",
  "page/content/nav.ts",
  "empty/empty-state.tsx",
  "empty/schema.ts",
  "empty/index.ts",
  "pricing/pricing-card.tsx",
  "pricing/constants.ts",
  "pricing/pricing-columns.tsx",
  "pricing/schema.ts",
  "pricing/index.ts",
  "page/content/shared.ts",
  "page/page-config.ts",
  "page/render-page.tsx",
  "page/resolve-theme.ts",
  "page/section-registry.generated.tsx",
  "page/section-shell-settings.ts",
  "page/section-shell.tsx",
  "page/section-tones.ts",
  "page/sections.ts",
  "page/theme-config.ts",
  "page/theme-css.ts",
  "page/theme-fonts.generated.ts",
  "page/theme-style.tsx",
] as const;

export function planPageDelivery(patternIds: readonly string[]): PatternDelivery {
  const sections = planPatternDelivery(patternIds);
  const rendererFiles = PAGE_RENDERER_FILES.map((source) => ({
    source,
    target: `${PATTERNS_TARGET_DIR}/${source}`,
  }));
  const files = [...new Map([...sections.files, ...rendererFiles].map((file) => [file.target, file])).values()].sort(
    (left, right) => (left.target < right.target ? -1 : 1),
  );
  return { ...sections, files };
}
