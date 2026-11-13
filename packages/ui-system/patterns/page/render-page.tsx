import { CinematicHero } from "@/components/patterns/hero/cinematic-hero";
import { isHeroSection, type HeroSection, type PageConfig, type PageSection } from "@/components/patterns/page/page-config";
import { resolveHeroSettings, resolveSectionAnimation } from "@/components/patterns/page/resolve-theme";
import { SectionShell } from "@/components/patterns/page/section-shell";
import { SECTION_COMPONENTS } from "@/components/patterns/page/section-registry.generated";
import type { ThemeConfig } from "@/components/patterns/page/theme-config";

function HeroView({ section, theme }: { section: HeroSection; theme: ThemeConfig }) {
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

function ContentView({ section, theme }: { section: Exclude<PageSection, HeroSection>; theme: ThemeConfig }) {
  const Component = SECTION_COMPONENTS[section.type];
  if (!Component) throw new Error(`No component is registered for section type ${section.type}`);
  const { content, layout, style, animation } = section.settings;
  return (
    <SectionShell sectionType={section.type} layout={layout} style={style} animation={resolveSectionAnimation(animation, theme)}>
      <Component {...(content as Record<string, unknown>)} />
    </SectionShell>
  );
}

function SectionView({ section, theme }: { section: PageSection; theme: ThemeConfig }) {
  return isHeroSection(section) ? <HeroView section={section} theme={theme} /> : <ContentView section={section} theme={theme} />;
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
