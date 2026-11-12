import { runtimeThemeCss, themeFontsHref } from "@/components/patterns/page/theme-css";
import type { ThemeConfig } from "@/components/patterns/page/theme-config";

const THEME_STYLE_ID = "theme-config";
const THEME_PRECEDENCE = "default";

export function ThemeStyle({ theme }: { theme: ThemeConfig }) {
  return (
    <>
      <link rel="stylesheet" href={themeFontsHref(theme.fonts)} precedence={THEME_PRECEDENCE} />
      <style href={THEME_STYLE_ID} precedence={THEME_PRECEDENCE}>
        {runtimeThemeCss(theme)}
      </style>
    </>
  );
}
