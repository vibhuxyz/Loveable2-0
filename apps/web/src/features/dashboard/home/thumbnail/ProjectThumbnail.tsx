import { AppWindow } from "lucide-react";
import type { Project } from "@/features/projects/schemas/projectSchemas";
import { useProjectThumbnail } from "@/features/projects/hooks/useProjectThumbnail";

const WEB_URL = /^https?:\/\//i;

export function ProjectThumbnail({ project }: { project: Project }) {
  const liveUrl = project.previewUrl && WEB_URL.test(project.previewUrl) ? project.previewUrl : null;
  const shotUrl = useProjectThumbnail(project.id, liveUrl === null);
  return (
    <span aria-hidden="true" className="pointer-events-none grid aspect-8/5 w-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-black/5 bg-white shadow-xs sm:w-36">
      {liveUrl ? (
        <span className="relative size-full overflow-hidden">
          <iframe src={liveUrl} title={project.name} loading="lazy" sandbox="allow-scripts allow-same-origin" tabIndex={-1}
            className="absolute top-0 left-0 size-[1000%] origin-top-left scale-10 border-0" />
        </span>
      ) : shotUrl ? (
        <img src={shotUrl} alt="" width={144} height={90} className="size-full object-cover object-top" />
      ) : (
        <span className="grid size-full place-items-center bg-linear-to-br from-sky-100 via-white to-indigo-100 text-sky-800">
          <AppWindow size={28} />
        </span>
      )}
    </span>
  );
}
