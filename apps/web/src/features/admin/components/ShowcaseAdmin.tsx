import { ShowcaseItemInput, type ShowcaseItem } from "@repo/contracts";
import { useState } from "react";
import { Button } from "@/shared/components/ui/Button";
import { adminApi } from "../api/adminApi";
import { useAdminMutation, useAdminShowcase } from "../hooks/useAdmin";
import { INPUT_CLASS, LabeledField } from "./LabeledField";
import { VideoField } from "./VideoField";

const KINDS = ["FULL RUN", "VIDEO", "LIVE"] as const;

function ShowcaseForm({ item, onDone }: { readonly item: ShowcaseItem | null; readonly onDone: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [copy, setCopy] = useState(item?.copy ?? "");
  const [kind, setKind] = useState<(typeof KINDS)[number]>(KINDS.find((value) => value === item?.kind) ?? "VIDEO");
  const [videoUrl, setVideoUrl] = useState<string | null>(item?.videoUrl ?? null);
  const [sortOrder, setSortOrder] = useState(item?.sortOrder ?? 0);
  const [error, setError] = useState<string | null>(null);
  const save = useAdminMutation((input: ShowcaseItemInput) => adminApi.saveShowcase(item?.id ?? null, input));

  const submit = () => {
    const parsed = ShowcaseItemInput.safeParse({ name, copy, kind, videoUrl, sortOrder, isPublished: item?.isPublished ?? true });
    if (!parsed.success) return setError(`${parsed.error.issues[0]?.path.join(".")}: ${parsed.error.issues[0]?.message}`);
    setError(null);
    save.mutate(parsed.data, { onSuccess: onDone });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface-2 p-5">
      <LabeledField label="Title"><input className={INPUT_CLASS} value={name} onChange={(e) => setName(e.target.value)} /></LabeledField>
      <LabeledField label="Caption"><input className={INPUT_CLASS} value={copy} onChange={(e) => setCopy(e.target.value)} /></LabeledField>
      <div className="grid gap-4 sm:grid-cols-2">
        <LabeledField label="Tag">
          <select className={INPUT_CLASS} value={kind} onChange={(e) => setKind(KINDS.find((value) => value === e.target.value) ?? "VIDEO")}>
            {KINDS.map((value) => <option key={value}>{value}</option>)}
          </select>
        </LabeledField>
        <LabeledField label="Sort order"><input type="number" className={INPUT_CLASS} value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></LabeledField>
      </div>
      <VideoField value={videoUrl} onChange={setVideoUrl} />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {save.isError ? <p className="text-sm text-danger">{save.error.message}</p> : null}
      <div className="flex gap-2">
        <Button onClick={submit} disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        <Button variant="outline" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  );
}

export function ShowcaseAdmin() {
  const { data, isLoading, error } = useAdminShowcase();
  const remove = useAdminMutation(adminApi.deleteShowcase);
  const [editing, setEditing] = useState<ShowcaseItem | "new" | null>(null);

  if (editing) return <ShowcaseForm key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} onDone={() => setEditing(null)} />;
  if (isLoading) return <p className="text-sm text-muted">Loading showcase…</p>;
  if (error) return <p className="text-sm text-danger">{error.message}</p>;

  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing("new")}>Add showcase card</Button>
      {data?.map((item) => (
        <div key={item.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">{item.name}</div>
            <div className="truncate text-xs text-muted">{item.kind} · {item.videoUrl ? "video" : "no video"}</div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setEditing(item)}>Edit</Button>
          <Button variant="danger" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(item.id)}>Delete</Button>
        </div>
      ))}
    </div>
  );
}
