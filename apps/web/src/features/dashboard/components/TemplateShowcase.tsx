import { TemplateList, type TemplateItem } from "@/shared/templates";

export function TemplateShowcase({ onSelectTemplate }: { onSelectTemplate: (template: TemplateItem) => void }) {
  return (
    <section className="space-y-10">
      <div>
        <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">Ready-to-use templates</h2>
        <p className="mt-2 text-base text-foreground-secondary sm:text-lg">Production-ready apps you can deploy in minutes.</p>
      </div>
      <TemplateList onSelectTemplate={onSelectTemplate} />
    </section>
  );
}
