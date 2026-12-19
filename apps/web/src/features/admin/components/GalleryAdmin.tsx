import { Button } from "@/shared/components/ui/Button";
import { adminApi } from "../api/adminApi";
import { useAdminGallery, useAdminMutation } from "../hooks/useAdmin";

export function GalleryAdmin() {
  const { data, isLoading, error } = useAdminGallery();
  const remove = useAdminMutation(adminApi.removeFromGallery);
  if (isLoading) return <p className="text-sm text-muted">Loading gallery…</p>;
  if (error) return <p className="text-sm text-danger">{error.message}</p>;
  if (data?.length === 0) return <p className="text-sm text-muted">No user apps have been added to the Live Preview gallery yet.</p>;
  return (
    <div className="space-y-3">
      {data?.map((app) => (
        <div key={app.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">{app.name}</div>
            <div className="truncate text-xs text-muted">{app.publicUrl}</div>
          </div>
          <Button variant="danger" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(app.id)}>Remove from preview</Button>
        </div>
      ))}
    </div>
  );
}
