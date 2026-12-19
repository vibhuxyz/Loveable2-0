import type { Project } from "@/features/projects/schemas/projectSchemas";
import { CreateBentoTile } from "./CreateBentoTile";
import { buildBentoItems, CREATE_SLOT, slotAt } from "./layout";
import { ProjectBentoTile } from "./ProjectBentoTile";

interface BentoGridProps {
  readonly projects: readonly Project[];
  readonly onOpenCreate: () => void;
  readonly onDelete: (project: Project) => void;
}

export function BentoGrid({ projects, onOpenCreate, onDelete }: BentoGridProps) {
  return (
    <div className="group/bento grid auto-rows-[260px] grid-cols-1 gap-3 sm:grid-cols-2 lg:auto-rows-[200px] lg:grid-flow-dense lg:grid-cols-4">
      {buildBentoItems(projects).map((item, index) => {
        return item.kind === "create" ? (
          <CreateBentoTile key="create" slot={CREATE_SLOT} onOpenCreate={onOpenCreate} />
        ) : (
          <ProjectBentoTile key={item.project.id} project={item.project} slot={slotAt(index - 1)} onDelete={onDelete} />
        );
      })}
    </div>
  );
}
