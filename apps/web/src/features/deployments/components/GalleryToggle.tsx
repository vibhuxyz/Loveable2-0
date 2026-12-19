import { useState } from "react";
import { Button } from "@/shared/components/ui/Button";
import { useSetGallery } from "../hooks/useDeployment";

function toHttpsUrl(aliasUrl: string): string {
  return /^https?:\/\//.test(aliasUrl) ? aliasUrl : `https://${aliasUrl}`;
}

export function GalleryToggle({ projectId, aliasUrl }: { readonly projectId: string; readonly aliasUrl: string }) {
  const setGallery = useSetGallery(projectId);
  const [isPublic, setIsPublic] = useState(false);

  const toggle = () =>
    setGallery.mutate(
      { isPublic: !isPublic, publicUrl: isPublic ? null : toHttpsUrl(aliasUrl) },
      { onSuccess: (result) => setIsPublic(result.isPublic) },
    );

  return (
    <>
      <Button variant="outline" size="md" className="px-4 py-2 text-[13px]" onClick={toggle} disabled={setGallery.isPending}>
        {isPublic ? "Remove from gallery" : "Show in gallery"}
      </Button>
      {setGallery.isError && <span className="text-xs text-danger">{setGallery.error.message}</span>}
    </>
  );
}
