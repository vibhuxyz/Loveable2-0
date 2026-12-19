import type { TemplateItem } from "./data";

export interface CommunityApp {
  readonly id: string;
  readonly name: string;
  readonly publicUrl: string;
}

export type CarouselSlide =
  | { readonly kind: "template"; readonly id: string; readonly name: string; readonly template: TemplateItem }
  | { readonly kind: "app"; readonly id: string; readonly name: string; readonly app: CommunityApp };

export function buildSlides(templates: readonly TemplateItem[], apps: readonly CommunityApp[]): readonly CarouselSlide[] {
  return [
    ...templates.map((template) => ({ kind: "template" as const, id: template.id, name: template.name, template })),
    ...apps.map((app) => ({ kind: "app" as const, id: app.id, name: app.name, app })),
  ];
}
