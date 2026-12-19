import { Plus } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { BentoTile } from "./BentoTile";
import type { BentoSlot } from "./layout";

export function CreateBentoTile({ slot, onOpenCreate }: { readonly slot: BentoSlot; readonly onOpenCreate: () => void }) {
  return (
    <BentoTile className={cn("border-2 border-dashed border-lime bg-surface/40 hover:bg-surface-2/70", slot.className)}>
      <button
        type="button"
        onClick={onOpenCreate}
        className="absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-3 p-5 text-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lime"
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-lime text-black transition-transform duration-300 group-hover/tile:rotate-90">
          <Plus className="size-6" />
        </span>
        <span>
          <span className="block text-sm font-bold text-lime">Create new project</span>
          <span className="mt-0.5 block text-xs text-muted">Start from scratch or a template</span>
        </span>
      </button>
    </BentoTile>
  );
}
