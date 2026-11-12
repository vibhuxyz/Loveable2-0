import { CinematicHero } from "@/components/patterns/hero/cinematic-hero";
import type { PageConfig, PageSection } from "@/components/patterns/page/page-config";
import { resolveHeroSettings } from "@/components/patterns/page/resolve-theme";
import type { ThemeConfig } from "@/components/patterns/page/theme-config";

function SectionView({ section, theme }: { section: PageSection; theme: ThemeConfig }) {
  switch (section.type) {
    case "hero.cinematic": {
      const { content, layout } = section.settings;
      const { style, animation } = resolveHeroSettings(section.settings, theme);
      return (
        <CinematicHero
          image={content.image}
          title={content.title}
          subtitle={content.subtitle}
          actions={content.actions}
          layout={layout}
          style={style}
          animation={animation}
        />
      );
    }
    default: {
      const unhandled: never = section.type;
      throw new Error(`Unhandled section type ${String(unhandled)}`);
    }
  }
}

export function RenderPage({ page, theme }: { page: PageConfig; theme: ThemeConfig }) {
  return (
    <>
      {page.order.map((id) => {
        const section = page.sections[id];
        return section ? <SectionView key={id} section={section} theme={theme} /> : null;
      })}
    </>
  );
}
