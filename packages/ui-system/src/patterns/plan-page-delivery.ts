import { PATTERNS_TARGET_DIR, planPatternDelivery } from "./plan-delivery";
import type { PatternDelivery } from "./types";

export const PAGE_RENDERER_FILES = [
  "page/app-config.ts",
  "page/page-config.ts",
  "page/render-page.tsx",
  "page/resolve-theme.ts",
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
