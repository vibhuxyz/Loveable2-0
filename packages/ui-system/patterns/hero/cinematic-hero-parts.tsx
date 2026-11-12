"use client";

import { motion } from "framer-motion";
import Magnet from "@/components/patterns/effects/pointer/magnet";
import {
  ACTION_BASE_CLASS,
  ALIGN_CLASS,
  TITLE_CLASS,
} from "@/components/patterns/hero/cinematic-hero.classes";
import type {
  HeroCinematicAnimation,
  HeroCinematicLayout,
  HeroCinematicStyle,
} from "@/components/patterns/hero/cinematic-hero.settings";
import { MaskedText } from "@/components/patterns/shared/masked-text";
import {
  DURATION_S,
  EASE_OUT,
  REVEAL_OFFSET_PX,
  scaleSeconds,
} from "@/components/patterns/shared/motion";
import { RADIUS_CLASS } from "@/components/patterns/shared/radius";

const ACTIONS_DELAY_S = 0.4;
const MAX_SECONDARY_ACTIONS = 2;

interface HeroAction {
  label: string;
  href: string;
}

function hiddenState(entrance: HeroCinematicAnimation["entrance"], isReduced: boolean) {
  if (entrance === "none") return false;
  if (entrance === "fade" || isReduced) return { opacity: 0 };
  return { opacity: 0, y: REVEAL_OFFSET_PX };
}

export function HeroTitle({
  text,
  align,
  animation,
}: {
  text: string;
  align: HeroCinematicLayout["align"];
  animation: HeroCinematicAnimation;
}) {
  const className = `${TITLE_CLASS} ${ALIGN_CLASS[align].text}`;
  if (animation.entrance === "none") return <h1 className={className}>{text}</h1>;
  return <MaskedText as="h1" playOnMount speed={animation.speed} text={text} className={className} />;
}

export function HeroActions({
  actions,
  align,
  style,
  isReduced,
}: {
  actions: readonly HeroAction[];
  align: HeroCinematicLayout["align"];
  style: HeroCinematicStyle;
  isReduced: boolean;
}) {
  const [primary, ...secondary] = actions;
  const radius = RADIUS_CLASS[style.radius];
  return (
    <div className={`mt-8 flex flex-wrap gap-3 ${ALIGN_CLASS[align].actions}`}>
      {primary && (
        <Magnet disabled={isReduced} padding={40} magnetStrength={4}>
          <a href={primary.href} className={`${ACTION_BASE_CLASS} ${radius} bg-primary text-primary-foreground`}>
            {primary.label}
          </a>
        </Magnet>
      )}
      {secondary.slice(0, MAX_SECONDARY_ACTIONS).map((action) => (
        <a key={action.href} href={action.href} className={`${ACTION_BASE_CLASS} ${radius} border border-current`}>
          {action.label}
        </a>
      ))}
    </div>
  );
}

export function HeroReveal({
  animation,
  isReduced,
  children,
}: {
  animation: HeroCinematicAnimation;
  isReduced: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={hiddenState(animation.entrance, isReduced)}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: scaleSeconds(DURATION_S.reveal, animation.speed),
        delay: isReduced ? 0 : scaleSeconds(ACTIONS_DELAY_S, animation.speed),
        ease: EASE_OUT,
      }}
    >
      {children}
    </motion.div>
  );
}
