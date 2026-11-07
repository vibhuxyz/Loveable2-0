import { z } from "zod";

const PageElementSchema = z.object({
  ref: z.string(),
  role: z.string(),
  name: z.string(),
  tag: z.string(),
  inputType: z.string().optional(),
  value: z.string().optional(),
  isDisabled: z.boolean(),
  isChecked: z.boolean().optional(),
  href: z.string().optional(),
});

const SnapshotSchema = z.object({
  title: z.string(),
  headings: z.array(z.string()),
  elements: z.array(PageElementSchema),
  totalCandidates: z.number().int().nonnegative(),
});

export type PageElement = z.infer<typeof PageElementSchema>;
export type PageSnapshot = z.infer<typeof SnapshotSchema>;

export function parseSnapshot(raw: unknown): PageSnapshot {
  return SnapshotSchema.parse(raw);
}
