"use client";

import { FolderUp } from "lucide-react";
import { useId, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Media, type MediaImage } from "@/components/patterns/shared/media";

export interface UploadModalProps {
  dropzoneLabel: string;
  hint: string;
  galleryHeading: string;
  gallery: readonly MediaImage[];
  cancelLabel: string;
  saveLabel: string;
  onClose: () => void;
}

export function UploadModal({ dropzoneLabel, hint, galleryHeading, gallery, cancelLabel, saveLabel, onClose }: UploadModalProps) {
  const inputId = useId();
  const [fileName, setFileName] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    setFileName(event.dataTransfer.files[0]?.name ?? null);
    setSelected(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-10 text-center transition-colors ${isDragging ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted"}`}
      >
        <FolderUp aria-hidden="true" className="size-8 text-foreground" />
        <span className="text-lg font-medium text-foreground">{fileName ?? dropzoneLabel}</span>
        <span className="text-sm text-muted-foreground">{hint}</span>
        <input id={inputId} type="file" className="sr-only" onChange={(event) => { setFileName(event.target.files?.[0]?.name ?? null); setSelected(null); }} />
      </label>
      {gallery.length > 0 && (
        <>
          <div className="flex items-center gap-4 text-sm text-muted-foreground" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />OR<span className="h-px flex-1 bg-border" />
          </div>
          <div className="flex flex-col gap-3">
            <Label className="text-base">{galleryHeading}</Label>
            <ul className="flex gap-3 overflow-x-auto rounded-2xl border border-border bg-card p-3">
              {gallery.map((image, index) => (
                <li key={image.alt + index}>
                  <button type="button" aria-pressed={selected === index} aria-label={image.alt || `Gallery image ${index + 1}`} onClick={() => { setSelected(index); setFileName(null); }} className={`relative block size-24 overflow-hidden rounded-xl bg-muted ring-offset-2 transition-shadow ${selected === index ? "ring-2 ring-primary" : "hover:ring-2 hover:ring-border"}`}>
                    <Media image={image} fill />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" size="lg" onClick={onClose}>{cancelLabel}</Button>
        <Button size="lg" disabled={fileName === null && selected === null} onClick={onClose}>{saveLabel}</Button>
      </div>
    </div>
  );
}
