import type { AdminTemplate } from "@repo/contracts";
import { useState } from "react";
import { Button } from "@/shared/components/ui/Button";
import { adminApi } from "../api/adminApi";
import { useAdminMutation, useAdminTemplates } from "../hooks/useAdmin";
import { TemplateForm } from "./TemplateForm";

type Editing = { readonly kind: "none" } | { readonly kind: "new" } | { readonly kind: "edit"; readonly template: AdminTemplate };

export function TemplatesAdmin() {
  const { data, isLoading, error } = useAdminTemplates();
  const remove = useAdminMutation(adminApi.deleteTemplate);
  const [editing, setEditing] = useState<Editing>({ kind: "none" });
  const close = () => setEditing({ kind: "none" });

  if (editing.kind !== "none") {
    return <TemplateForm key={editing.kind === "edit" ? editing.template.id : "new"} template={editing.kind === "edit" ? editing.template : null} onDone={close} />;
  }
  if (isLoading) return <p className="text-sm text-muted">Loading templates…</p>;
  if (error) return <p className="text-sm text-danger">{error.message}</p>;

  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing({ kind: "new" })}>Add template</Button>
      {data?.length === 0 ? <p className="text-sm text-muted">No templates yet. The site shows its built-in samples until you add one.</p> : null}
      {data?.map((template) => (
        <div key={template.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">{template.name}</div>
            <div className="truncate text-xs text-muted">
              {template.slug} · {template.videoUrl ? "video" : "no video"} · {template.skills ? "skills" : "no skills"} · {template.isPublished ? "published" : "draft"}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditing({ kind: "edit", template })}>Edit</Button>
          <Button variant="danger" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(template.id)}>Delete</Button>
        </div>
      ))}
      {remove.isError ? <p className="text-sm text-danger">{remove.error.message}</p> : null}
    </div>
  );
}
