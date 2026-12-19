import { ChunkyButton } from "@/shared/components/buttons";
import { PLATFORM_FEATURES } from "../data/sectionContent";
import { cn } from "@/shared/lib/cn";
import { AGENT_TILE_STYLE, AgentWorkspaceVisual, FEATURE_TILE_STYLES, PlatformVisual } from "./platform-visuals";


const TILE_CLASS = "flex min-w-0 flex-col gap-2 rounded-2xl border border-border p-3.5 transition duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-black/50 motion-reduce:transform-none";

export function PlatformSection() {
  return (
    <section id="platform" className="border-b border-border-soft px-6 py-16 sm:py-26">
      <div className="mx-auto max-w-350">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-140">
            <h2 className="m-0 text-sm font-bold tracking-[0.14em] text-lime">PLATFORM</h2>
            <p className="mt-3 text-[26px] leading-tight font-bold tracking-tighter sm:text-[42px]">
              Backend included, not bolted on.
            </p>
          </div>
          <ChunkyButton href="#top" tone="solid" className="flex-none">
            Try for free
          </ChunkyButton>
        </div>

        <div className="grid auto-rows-[minmax(160px,auto)] grid-cols-1 gap-3 md:grid-cols-4">
          <div className={cn(TILE_CLASS, AGENT_TILE_STYLE.className, AGENT_TILE_STYLE.hoverBorder, "bg-linear-to-b", AGENT_TILE_STYLE.tint)}>
            <span className="font-geist-mono text-[10.5px] text-lime">AGENT WORKSPACE</span>
            <p className="m-0 max-w-120 text-[17px] leading-[1.15] font-bold tracking-tight sm:text-[21px]">
              Chat on the left, your running app on the right.
            </p>
            <AgentWorkspaceVisual />
            <div className="flex flex-wrap gap-2">
              {["Hot reload", "Diff review", "Rollback"].map((chip) => (
                <span key={chip} className="rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] text-foreground-secondary">
                  {chip}
                </span>
              ))}
            </div>
          </div>

          {PLATFORM_FEATURES.map((feature, index) => {
            const style = FEATURE_TILE_STYLES[index];
            return (
              <div key={feature.tag} className={cn(TILE_CLASS, style?.className, style?.hoverBorder, "bg-linear-to-b", style?.tint)}>
                <span className="font-geist-mono text-[10.5px] text-muted">{feature.tag}</span>
                <div className="text-[15px] font-bold tracking-tight">{feature.name}</div>
                <PlatformVisual tag={feature.tag} />
                <div className="font-geist-mono text-[11.5px] text-blue">{feature.meta}</div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
