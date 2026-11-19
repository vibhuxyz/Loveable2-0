"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { API_BASE_PATH } from "../constants";
import type { UploaderDescriptor } from "../describe";
import type { ImageView } from "../types";
import { AppImage } from "./AppImage";
import { ImageUploader } from "./ImageUploader";

type Loaded = { status: "loading" } | { status: "failed"; message: string } | { status: "ready"; images: readonly ImageView[] };

async function fetchImages(signal?: AbortSignal): Promise<Loaded | null> {
  try {
    const response = await fetch(API_BASE_PATH, { signal });
    const body = (await response.json()) as { images?: ImageView[]; error?: { message?: string } };
    return response.ok && body.images ? { status: "ready", images: body.images } : { status: "failed", message: body.error?.message ?? "Could not load images" };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    return { status: "failed", message: "Could not reach the server" };
  }
}

export function ImageGallery({ uploader }: { uploader: UploaderDescriptor }) {
  const [state, setState] = useState<Loaded>({ status: "loading" });
  const [pendingDelete, setPendingDelete] = useState<ImageView | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    fetchImages(controller.signal).then((next) => {
      if (next) setState(next);
    });
    return () => controller.abort();
  }, [reloadCount]);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setIsDeleting(true);
    await fetch(`${API_BASE_PATH}/${pendingDelete.id}`, { method: "DELETE" });
    setIsDeleting(false);
    setPendingDelete(null);
    reload();
  }

  return (
    <section className="mx-auto w-full max-w-5xl p-6">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Images</h1>
      <Card className="mt-6 rounded-3xl p-6">
        <ImageUploader uploader={uploader} onUploaded={reload} />
      </Card>
      {state.status === "loading" && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-56 w-full rounded-3xl" />
          ))}
        </div>
      )}
      {state.status === "failed" && (
        <p role="alert" className="mt-6 text-destructive">
          {state.message}
        </p>
      )}
      {state.status === "ready" && state.images.length === 0 && <p className="mt-6 text-center text-muted-foreground">No images yet.</p>}
      {state.status === "ready" && state.images.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.images.map((image) => (
            <li key={image.id}>
              <Card className="gap-3 overflow-hidden rounded-3xl py-0">
                <CardContent className="p-0">
                  <AppImage slot={image.slot} src={image.url} alt={`${image.slot} image`} className="w-full" />
                </CardContent>
                <CardFooter className="justify-between px-4 pb-4">
                  <Badge variant="secondary">{image.slot}</Badge>
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setPendingDelete(image)}>
                    Delete
                  </Button>
                </CardFooter>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this image?</DialogTitle>
            <DialogDescription>It is removed from your library. The stored file stays with your media provider until the platform can delete it.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" isLoading={isDeleting} onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
