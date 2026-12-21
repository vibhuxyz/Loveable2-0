import { useEffect, useRef } from "react";
import { BRAND_BASE_NAME, BRAND_NAME, BRAND_VERSION } from "@/shared/components/brand";
import "./title.css";

export function GalleryTitle() {
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = title.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      element.toggleAttribute("data-reveal", entry?.isIntersecting ?? false);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <h2 id="work-title" ref={title} aria-label={`Built with ${BRAND_NAME}`}
      className="flex flex-wrap items-baseline justify-center gap-x-[0.22em] px-4 pt-14 pb-6 text-center text-[clamp(2.5rem,6.6vw,7rem)] leading-none font-medium tracking-tighter text-stone-100 sm:pt-20 sm:pb-10">
      <span aria-hidden="true" className="overflow-hidden py-1">
        <span className="inline-block">Built</span>{" "}
        <span className="inline-block">with</span>
      </span>
      <span aria-hidden="true" className="overflow-hidden px-[0.08em] py-1 font-serif font-normal text-violet-300 italic">
        <span className="inline-block">{BRAND_BASE_NAME}</span>
        <span className="ml-[0.2em] inline-block align-top font-geist text-[0.32em] leading-loose tracking-tight not-italic">{BRAND_VERSION}</span>
      </span>
    </h2>
  );
}
