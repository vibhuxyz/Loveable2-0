"use client";

import { motion } from "framer-motion";
import {
  ALIGN_CLASS,
  HEIGHT_CLASS,
  SCRIM_CLASS,
} from "@/components/patterns/hero/cinematic-hero.classes";
import {
  HERO_CINEMATIC_DEFAULTS,
  type HeroCinematicAnimation,
  type HeroCinematicLayout,
  type HeroCinematicStyle,
} from "@/components/patterns/hero/cinematic-hero.settings";
import { HeroActions, HeroReveal, HeroTitle } from "@/components/patterns/hero/cinematic-hero-parts";
import { Media, type MediaImage } from "@/components/patterns/shared/media";
import { DURATION_S, EASE_OUT, scaleSeconds } from "@/components/patterns/shared/motion";
import { ON_IMAGE_TEXT_CLASS } from "@/components/patterns/shared/on-image";
import { usePrefersReducedMotion } from "@/components/patterns/shared/reduced-motion";

const IMAGE_START_SCALE = 1.08;

export interface CinematicHeroProps {
  image: MediaImage;
  title: string;
  subtitle?: string;
  actions: readonly { label: string; href: string }[];
}

export interface CinematicHeroSettingsProps {
  layout?: HeroCinematicLayout;
  style?: HeroCinematicStyle;
  animation?: HeroCinematicAnimation;
}

export function CinematicHero({
  image,
  title,
  subtitle,
  actions,
  layout = HERO_CINEMATIC_DEFAULTS.layout,
  style = HERO_CINEMATIC_DEFAULTS.style,
  animation = HERO_CINEMATIC_DEFAULTS.animation,
}: CinematicHeroProps & CinematicHeroSettingsProps) {
  const isReduced = usePrefersReducedMotion();
  const align = ALIGN_CLASS[layout.align];
  const hasImageZoom = animation.imageMotion === "zoom" && !isReduced;
  return (
    <section
      data-section="hero.cinematic"
      className={`relative isolate flex ${HEIGHT_CLASS[layout.height]} ${align.section} overflow-hidden bg-muted`}
    >
      <motion.div
        className="absolute inset-0 -z-10"
        initial={hasImageZoom ? { scale: IMAGE_START_SCALE } : false}
        animate={{ scale: 1 }}
        transition={{ duration: scaleSeconds(DURATION_S.heroImage, animation.speed), ease: EASE_OUT }}
      >
        <Media image={image} fill priority />
      </motion.div>
      <div className={`absolute inset-0 -z-10 ${SCRIM_CLASS[style.scrim]}`} aria-hidden="true" />
      <div className={`mx-auto w-full max-w-screen-2xl px-4 pb-16 md:px-8 md:pb-24 ${ON_IMAGE_TEXT_CLASS}`}>
        <HeroTitle text={title} align={layout.align} animation={animation} />
        <HeroReveal animation={animation} isReduced={isReduced}>
          {subtitle && (
            <p className={`mt-4 max-w-xl text-lg uppercase tracking-wide md:text-2xl ${align.text}`}>{subtitle}</p>
          )}
          <HeroActions actions={actions} align={layout.align} style={style} isReduced={isReduced} />
        </HeroReveal>
      </div>
    </section>
  );
}
