import { X } from "lucide-react";
import { IntegrationLogo } from "@/shared/components/integration-logo";
import { useIntegrationSkillStore } from "./store";

export function IntegrationChip() {
  const selected = useIntegrationSkillStore((state) => state.selected);
  const clear = useIntegrationSkillStore((state) => state.clear);
  if (selected === null) return null;
  return (
    <div className="mx-4 mb-2 flex items-center gap-2 rounded-lg border border-lime/40 bg-lime/10 px-3 py-1.5 text-[12px] text-foreground">
      <IntegrationLogo provider={selected.provider} className="size-5 shrink-0" />
      <span className="truncate">
        Integrating <strong className="font-medium">{selected.name}</strong> — describe how you want it used, then send
      </span>
      <button
        type="button"
        aria-label={`Remove ${selected.name} integration`}
        onClick={clear}
        className="ml-auto grid size-5 shrink-0 cursor-pointer place-items-center rounded text-muted hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
