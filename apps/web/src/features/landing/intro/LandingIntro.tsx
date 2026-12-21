import { useState } from "react";
import { BrandName } from "@/shared/components/brand";
import "./intro.css";

const PREVIEWS = [
  "pulse-f54b9416", "hiring-alt-9b3ad9a4", "sound-b4751fcc",
  "studio-1831efa5", "build-1f3e8b31", "hiring-02c72ea0",
] as const;

export function LandingIntro() {
  const [isFinished, setFinished] = useState(false);
  if (isFinished) return null;

  return (
    <button type="button" aria-label="Skip introduction" data-landing-intro=""
      onClick={() => setFinished(true)}
      onBlur={() => setFinished(true)}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setFinished(true);
      }}>
      <span aria-hidden="true" className="absolute inset-0">
        {PREVIEWS.map((image) => (
          <img key={image} src={`/showcase/${image}.webp`} alt="" width={768} height={432}
            className="absolute rounded-xl border-4 border-white object-cover" />
        ))}
      </span>
      <span data-intro-copy="" className="relative grid max-w-md gap-3 px-6 text-balance">
        <span className="text-2xl font-medium tracking-tight sm:text-3xl">Build without breaking focus</span>
        <span className="text-sm text-zinc-600 sm:text-base">Describe your idea, then shape your website as you see it come to life.</span>
      </span>
      <span className="absolute bottom-6 grid justify-items-center gap-3">
        <BrandName className="text-lg font-bold" />
        <span data-intro-bar="" className="h-1 w-40 overflow-hidden rounded-full bg-zinc-300" />
      </span>
    </button>
  );
}
