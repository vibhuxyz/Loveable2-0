import { TemplateList } from "@/shared/templates";

export function TemplatesSection({ onUseTemplate }: { readonly onUseTemplate: () => void }) {
  return (
    <section id="templates" className="border-b border-border-soft px-6 py-16 sm:py-26">
      <div className="mx-auto max-w-350 space-y-12">
        <div className="max-w-180">
          <h2 className="m-0 text-sm font-bold tracking-[0.14em] text-lime">TEMPLATES</h2>
          <p className="mt-3 text-[26px] leading-tight font-bold tracking-tighter sm:text-[42px]">
            Start from a production-ready app.
          </p>
        </div>
        <TemplateList onSelectTemplate={onUseTemplate} />
      </div>
    </section>
  );
}
