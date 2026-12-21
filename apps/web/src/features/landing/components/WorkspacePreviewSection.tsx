import { GALLERY_MAX_ITEMS } from "@repo/contracts";
import { ArrowUpRight } from "lucide-react";
import { useGallery } from "../hooks";
import { ProjectWall } from "../showcase";

export function WorkspacePreviewSection() {
  const { data = [] } = useGallery();
  return (
    <section id="workspace" aria-labelledby="work-title" className="border-b border-border-soft bg-background-deep">
      <ProjectWall />
      {data.length > 0 && (
        <nav aria-label="Published projects" className="flex flex-wrap justify-center gap-3 p-6">
          {data.slice(0, GALLERY_MAX_ITEMS).map((site) => (
            <a key={site.id} href={site.publicUrl} target="_blank" rel="noopener noreferrer"
              className="flex max-w-full items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-surface">
              <span className="max-w-56 truncate">{site.name}</span>
              <ArrowUpRight size={16} aria-hidden />
            </a>
          ))}
        </nav>
      )}
    </section>
  );
}
