import type { Project } from "@/features/projects/schemas/projectSchemas";

export interface BentoSlot {
  readonly className: string;
  readonly isNarrow: boolean;
}

export type BentoItem =
  | { readonly kind: "create" }
  | { readonly kind: "project"; readonly project: Project };

const SLOT_CYCLE: readonly BentoSlot[] = [
  { className: "sm:col-span-2 lg:row-span-2", isNarrow: false },
  { className: "lg:row-span-3", isNarrow: true },
  { className: "lg:row-span-3", isNarrow: true },
  { className: "sm:col-span-2 lg:row-span-2", isNarrow: false },
];

export const CREATE_SLOT: BentoSlot = { className: "", isNarrow: true };

export function slotAt(index: number): BentoSlot {
  return SLOT_CYCLE[index % SLOT_CYCLE.length] ?? { className: "", isNarrow: true };
}

export function buildBentoItems(projects: readonly Project[]): BentoItem[] {
  const items: BentoItem[] = projects.map((project) => ({ kind: "project", project }));
  return [{ kind: "create" }, ...items];
}
