"use client";

import { Upload } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { API_BASE_PATH } from "../constants";
import type { UploaderDescriptor } from "../describe";

function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

function checkFile(file: File, uploader: UploaderDescriptor): string | null {
  if (!(uploader.allowedTypes as readonly string[]).includes(file.type)) return `Use one of: ${uploader.allowedTypes.map((type) => type.replace("image/", "")).join(", ")}`;
  if (file.size > uploader.maxBytes) return `This image is ${formatBytes(file.size)}. The limit is ${formatBytes(uploader.maxBytes)}.`;
  return null;
}

export function ImageUploader({ uploader, onUploaded }: { uploader: UploaderDescriptor; onUploaded: () => void }) {
  const fileId = useId();
  const [slot, setSlot] = useState(uploader.slots[0]?.name ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const problem = checkFile(file, uploader);
    if (problem) {
      setError(problem);
      return;
    }
    setIsPending(true);
    setError(null);
    const form = new FormData();
    form.set("slot", slot);
    form.set("file", file);
    const response = await fetch(`${API_BASE_PATH}/upload`, { method: "POST", body: form });
    if (response.ok) {
      setFile(null);
      onUploaded();
    } else {
      setError(((await response.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? "The upload failed");
    }
    setIsPending(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-4">
      <div className="flex flex-col gap-2">
        <Label>Slot</Label>
        <Select value={slot} onValueChange={setSlot}>
          <SelectTrigger className="h-10 w-48" aria-label="Slot">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {uploader.slots.map((item) => (
              <SelectItem key={item.name} value={item.name}>
                {item.name} ({item.aspectRatio})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-w-64 flex-1 flex-col gap-2">
        <Label htmlFor={fileId}>Image (up to {formatBytes(uploader.maxBytes)})</Label>
        <Input
          id={fileId}
          type="file"
          accept={uploader.allowedTypes.join(",")}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setError(null);
          }}
        />
      </div>
      <Button type="submit" isLoading={isPending} disabled={!file}>
        <Upload aria-hidden="true" />
        Upload
      </Button>
      {error && (
        <p role="alert" className="w-full rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
