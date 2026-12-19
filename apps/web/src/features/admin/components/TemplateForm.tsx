import { SiteTemplateInput, type AdminTemplate } from "@repo/contracts";
import { useState } from "react";
import { Button } from "@/shared/components/ui/Button";
import { useAdminMutation } from "../hooks/useAdmin";
import { adminApi } from "../api/adminApi";
import { INPUT_CLASS, LabeledField } from "./LabeledField";
import { VideoField } from "./VideoField";

const DEFAULT_COLOR = "from-lime/15 via-lime/5 to-transparent";
const DEFAULT_ACCENT = "text-lime";

interface FormState {
  slug: string;
  name: string;
  description: string;
  tags: string;
  features: string;
  skills: string;
  videoUrl: string | null;
  sortOrder: number;
  isPublished: boolean;
}

const splitLines = (text: string, separator: RegExp) => text.split(separator).map((part) => part.trim()).filter(Boolean);

function stateFrom(template: AdminTemplate | null): FormState {
  return {
    slug: template?.slug ?? "",
    name: template?.name ?? "",
    description: template?.description ?? "",
    tags: template?.tags.join(", ") ?? "",
    features: template?.features.join("\n") ?? "",
    skills: template?.skills ?? "",
    videoUrl: template?.videoUrl ?? null,
    sortOrder: template?.sortOrder ?? 0,
    isPublished: template?.isPublished ?? true,
  };
}

export function TemplateForm({ template, onDone }: { readonly template: AdminTemplate | null; readonly onDone: () => void }) {
  const [form, setForm] = useState(() => stateFrom(template));
  const [error, setError] = useState<string | null>(null);
  const save = useAdminMutation((input: SiteTemplateInput) => adminApi.saveTemplate(template?.id ?? null, input));
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = () => {
    const parsed = SiteTemplateInput.safeParse({
      ...form,
      tags: splitLines(form.tags, /,/),
      features: splitLines(form.features, /\n/),
      color: template?.color ?? DEFAULT_COLOR,
      accent: template?.accent ?? DEFAULT_ACCENT,
    });
    if (!parsed.success) return setError(`${parsed.error.issues[0]?.path.join(".")}: ${parsed.error.issues[0]?.message}`);
    setError(null);
    save.mutate(parsed.data, { onSuccess: onDone });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface-2 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <LabeledField label="Name"><input className={INPUT_CLASS} value={form.name} onChange={(e) => set("name", e.target.value)} /></LabeledField>
        <LabeledField label="Slug (url id)"><input className={INPUT_CLASS} value={form.slug} onChange={(e) => set("slug", e.target.value)} /></LabeledField>
      </div>
      <LabeledField label="Description"><textarea rows={2} className={INPUT_CLASS} value={form.description} onChange={(e) => set("description", e.target.value)} /></LabeledField>
      <div className="grid gap-4 sm:grid-cols-2">
        <LabeledField label="Tags (comma separated)"><input className={INPUT_CLASS} value={form.tags} onChange={(e) => set("tags", e.target.value)} /></LabeledField>
        <LabeledField label="Sort order"><input type="number" className={INPUT_CLASS} value={form.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} /></LabeledField>
      </div>
      <LabeledField label="Features (one per line)"><textarea rows={4} className={INPUT_CLASS} value={form.features} onChange={(e) => set("features", e.target.value)} /></LabeledField>
      <LabeledField label="Skills (detailed instructions for building this template)">
        <textarea rows={12} className={`${INPUT_CLASS} font-geist-mono text-xs`} value={form.skills} onChange={(e) => set("skills", e.target.value)} />
      </LabeledField>
      <VideoField value={form.videoUrl} onChange={(url) => set("videoUrl", url)} />
      <label className="flex items-center gap-2 text-sm text-foreground-secondary">
        <input type="checkbox" checked={form.isPublished} onChange={(e) => set("isPublished", e.target.checked)} /> Published
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {save.isError ? <p className="text-sm text-danger">{save.error.message}</p> : null}
      <div className="flex gap-2">
        <Button onClick={submit} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save template"}</Button>
        <Button variant="outline" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  );
}
