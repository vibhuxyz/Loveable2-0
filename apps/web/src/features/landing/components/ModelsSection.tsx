import { OrbButton } from "@/shared/components/buttons";
import { Badge } from "@/shared/components/ui";
import { BRAND_NAME } from "@/shared/components/brand";
import { MODELS } from "../data";
import { ModelIcon } from "../models";

export function ModelsSection() {
  return (
    <section id="how" aria-labelledby="models-title" className="border-b border-border-soft px-6 py-14 sm:py-20">
      <div className="mx-auto grid max-w-350 items-stretch gap-4 xl:grid-cols-2">
        <div className="flex min-h-90 min-w-0 flex-wrap overflow-hidden rounded-[18px] border border-border bg-surface">
          <div className="flex min-w-0 flex-1 basis-75 flex-col justify-center gap-4 p-5 sm:p-8">
            <h2 id="models-title" className="text-[26px] leading-[102%] font-extrabold tracking-tight uppercase sm:text-4xl">
              Every frontier model,
              <br />
              <span className="text-lime">one build credit</span>
            </h2>
            <div className="flex flex-col gap-2.5 text-[14.5px] text-foreground-secondary">
              <span>✓ Route each step to the best model automatically</span>
              <span>✓ Bring your own keys, or use platform credits</span>
              <span>✓ Parallel agents on Standard and above</span>
            </div>
            <OrbButton href="#pricing" className="self-start">
              Start with free credits
            </OrbButton>
          </div>
          <div className="relative min-h-36 min-w-45 flex-1 basis-45 border-l border-border-soft bg-linear-to-br from-surface-2 to-surface">
            <div className="flex size-full items-center justify-center p-6 text-center font-geist-mono text-xs text-muted">
              App built on {BRAND_NAME}
            </div>
          </div>
        </div>

        <ul className="grid min-w-0 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {MODELS.map((model) => (
            <li
              key={model.name}
              className="flex min-h-[158px] min-w-0 flex-col gap-3 rounded-2xl border border-border bg-surface p-4 hover:bg-surface-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <span className={model.tint}><ModelIcon task={model.task} /></span>
                <span className="rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-foreground-secondary">
                  {model.task}
                </span>
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-2">
                <span className="text-[15.5px] font-bold tracking-tight text-foreground">
                  {model.name}
                </span>
                <Badge tone={model.pillTone} className="rounded-md px-1.5 py-0 text-[10.5px] font-extrabold tracking-wide">
                  {model.pill}
                </Badge>
              </div>
              <div className="text-[13.5px] leading-snug text-pretty text-foreground-secondary">
                {model.copy}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
