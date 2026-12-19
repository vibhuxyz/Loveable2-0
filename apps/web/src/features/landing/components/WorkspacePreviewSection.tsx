import { TemplateCarousel } from "@/shared/templates";
import { useGallery } from "../hooks/useGallery";

export function WorkspacePreviewSection({ onSeeLive }: { readonly onSeeLive: () => void }) {
  const { data: communityApps } = useGallery();
  return (
    <section id="workspace" className="border-b border-border-soft bg-background-deep/40 px-6 py-12 sm:py-20">
      <div className="mx-auto max-w-350">
        <TemplateCarousel onSeeLive={onSeeLive} communityApps={communityApps} />
      </div>
    </section>
  );
}
