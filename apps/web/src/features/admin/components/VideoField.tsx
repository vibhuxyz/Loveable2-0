import { Button } from "@/shared/components/ui/Button";
import { useVideoUpload } from "../hooks/useVideoUpload";

interface VideoFieldProps {
  readonly value: string | null;
  readonly onChange: (url: string | null) => void;
}

export function VideoField({ value, onChange }: VideoFieldProps) {
  const upload = useVideoUpload(onChange);
  return (
    <div className="space-y-2">
      <span className="text-xs font-semibold text-foreground-secondary">Loop video (Cloudinary)</span>
      {value ? <video src={value} muted loop autoPlay playsInline className="max-h-40 rounded-lg border border-border" /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-3">
          {upload.isPending ? "Uploading…" : value ? "Replace video" : "Upload video"}
          <input
            type="file"
            accept="video/*"
            className="sr-only"
            disabled={upload.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file);
              event.target.value = "";
            }}
          />
        </label>
        {value ? <Button variant="outline" size="sm" onClick={() => onChange(null)}>Remove</Button> : null}
        {upload.isError ? <span className="text-xs text-danger">{upload.error.message}</span> : null}
      </div>
    </div>
  );
}
