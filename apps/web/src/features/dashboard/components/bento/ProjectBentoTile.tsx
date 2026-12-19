import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Code2, Sparkles, Trash2 } from "lucide-react";
import { RuntimeEnvironmentBadge } from "@/features/projects/runtime-environment";
import type { Project } from "@/features/projects/schemas/projectSchemas";
import { cn } from "@/shared/lib/cn";
import { ProjectCardLiveFrame } from "../ProjectCardLiveFrame";
import { BentoTile } from "./BentoTile";
import { CHUNKY_BUTTON_CLASS, CHUNKY_DANGER_BUTTON_CLASS } from "./chunky-button";
import type { BentoSlot } from "./layout";
import { toneClasses } from "./tones";

interface ProjectBentoTileProps {
  readonly project: Project;
  readonly slot: BentoSlot;
  readonly onDelete: (project: Project) => void;
}

const OVERLAY_CHIP_CLASS = "rounded-xl bg-surface/90 backdrop-blur-sm";

function EnvironmentChip({ project }: { readonly project: Project }) {
  return (
    <span className={cn(OVERLAY_CHIP_CLASS, "p-1")}>
      <RuntimeEnvironmentBadge status={project.status} hasProductionDeployment={project.hasProductionDeployment} />
    </span>
  );
}

function ConsoleLabel({ className }: { readonly className?: string }) {
  return (
    <span className={cn("flex items-center gap-1 text-xs font-semibold transition-transform duration-300 group-hover/tile:translate-x-0.5", className)}>
      Console
      <ArrowUpRight className="size-4 transition-transform duration-300 group-hover/tile:rotate-12" />
    </span>
  );
}

function DeleteButton({ project, className, onDelete }: { readonly project: Project; readonly className: string; readonly onDelete: (project: Project) => void }) {
  return (
    <button
      type="button"
      aria-label={`Delete ${project.name}`}
      onClick={() => onDelete(project)}
      className={cn(CHUNKY_DANGER_BUTTON_CLASS, "absolute z-20 size-9", className)}
    >
      <Trash2 className="size-4" />
    </button>
  );
}

function PreviewTile({ project, slot, onDelete }: ProjectBentoTileProps) {
  const titleLimit = slot.isNarrow ? "max-w-[calc(100%-8.5rem)]" : "max-w-[calc(100%-16.5rem)]";
  return (
    <>
      <div className="absolute inset-2.5">
        <ProjectCardLiveFrame project={project} size="fill" />
      </div>
      <div className={cn(OVERLAY_CHIP_CLASS, "absolute left-5 top-12 z-20 flex items-center gap-3 p-2 pr-4", titleLimit)}>
        <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-lime/30 bg-lime/10 text-lime">
          <Code2 className="size-5" />
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-foreground">{project.name}</h3>
          <p className="text-xs text-muted">Updated recently</p>
        </div>
      </div>
      <Link
        to="/p/$projectId"
        params={{ projectId: project.id }}
        search={{ view: "editor" }}
        aria-label={`Open ${project.name} in the editor`}
        className={cn(
          CHUNKY_BUTTON_CLASS,
          "absolute right-16 top-12 z-20 h-9 opacity-0 focus-visible:opacity-100 group-hover/tile:opacity-100",
          slot.isNarrow ? "w-9" : "px-3.5",
        )}
      >
        <Sparkles className="size-4" />
        {!slot.isNarrow && "Open in editor"}
      </Link>
      <DeleteButton project={project} className="right-5 top-12" onDelete={onDelete} />
      <div className="absolute bottom-5 left-5 z-20">
        <EnvironmentChip project={project} />
      </div>
      <ConsoleLabel className={cn(OVERLAY_CHIP_CLASS, "absolute bottom-5 right-5 z-20 px-3 py-2 text-foreground")} />
    </>
  );
}

export function ProjectBentoTile({ project, slot, onDelete }: ProjectBentoTileProps) {
  const tone = toneClasses("surface");
  return (
    <BentoTile className={cn(tone.tile, slot.className)}>
      <Link
        to="/p/$projectId"
        params={{ projectId: project.id }}
        search={{ view: "console" }}
        aria-label={`Open ${project.name}`}
        className="absolute inset-0 z-10 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lime"
      />
      <PreviewTile project={project} slot={slot} onDelete={onDelete} />
    </BentoTile>
  );
}
