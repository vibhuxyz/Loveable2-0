"use client";

import { motion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { DURATION_S, EASE_OUT, REVEAL_OFFSET_PX, scaleSeconds } from "@/components/patterns/shared/motion";
import { usePrefersReducedMotion } from "@/components/patterns/shared/reduced-motion";
import { TONE_APPLY, TONE_CAPTURE } from "@/components/patterns/page/section-tones";
import type { ResolvedSectionAnimation, SectionLayout, SectionStyle } from "@/components/patterns/page/section-shell-settings";

const SPACING_CLASS = {
  none: "",
  compact: "py-8 md:py-12",
  normal: "py-16 md:py-24",
  spacious: "py-24 md:py-40",
} as const satisfies Record<SectionLayout["spacing"], string>;

const WIDTH_CLASS = {
  full: "",
  wide: "mx-auto w-full max-w-screen-2xl px-4 md:px-8",
  contained: "mx-auto w-full max-w-screen-xl px-4 md:px-8",
} as const satisfies Record<SectionLayout["width"], string>;

function hiddenState(entrance: ResolvedSectionAnimation["entrance"], isReduced: boolean) {
  if (entrance === "none") return false;
  if (entrance === "fade" || isReduced) return { opacity: 0 };
  return { opacity: 0, y: REVEAL_OFFSET_PX };
}

export function SectionShell({
  layout,
  style,
  animation,
  sectionType,
  children,
}: {
  layout: SectionLayout;
  style: SectionStyle;
  animation: ResolvedSectionAnimation;
  sectionType: string;
  children: ReactNode;
}) {
  const isReduced = usePrefersReducedMotion();
  const isToned = style.tone !== "default";
  return (
    <motion.div
      data-section-shell={sectionType}
      style={TONE_CAPTURE[style.tone] as CSSProperties}
      initial={hiddenState(animation.entrance, isReduced)}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: scaleSeconds(DURATION_S.reveal, animation.speed), ease: EASE_OUT }}
    >
      <div
        style={isToned ? (TONE_APPLY as CSSProperties) : undefined}
        className={`${isToned ? "bg-background text-foreground" : ""} ${SPACING_CLASS[layout.spacing]}`.trim()}
      >
        <div className={WIDTH_CLASS[layout.width]}>{children}</div>
      </div>
    </motion.div>
  );
}
