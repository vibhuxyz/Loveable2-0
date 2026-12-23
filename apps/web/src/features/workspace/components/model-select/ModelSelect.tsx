import { useState, type MouseEvent } from "react";
import { ChevronDown } from "lucide-react";
import {
  AVAILABLE_MODELS,
  canUseModel,
  DEFAULT_EFFORT_LEVEL,
  MODEL_MODE_IDS,
  MODEL_MODES,
  modelModeOf,
  parseEffortLevel,
  type EffortLevel,
} from "@repo/contracts";
import { useAuthStore } from "@/stores/authStore";
import { EFFORT_LABEL, EFFORT_LEVELS } from "./constants";
import { EffortRow } from "./EffortRow";
import { ModelOptionRow } from "./ModelOptionRow";

export function ModelSelect({
  value,
  effort,
  disabled,
  onChange,
  onEffortChange,
}: {
  value: string;
  effort: EffortLevel | undefined;
  disabled: boolean;
  onChange: (model: string) => void;
  onEffortChange: (effort: EffortLevel) => void;
}) {
  const plan = useAuthStore((state) => state.user?.plan ?? "FREE");
  const [open, setOpen] = useState(false);

  const currentEffort = parseEffortLevel(effort ?? DEFAULT_EFFORT_LEVEL);
  const selectedMode = modelModeOf(value);
  const activeName = selectedMode
    ? MODEL_MODES[selectedMode].name
    : (AVAILABLE_MODELS.find((model) => model.id === value)?.name ?? value);

  const select = (modelId: string) => {
    onChange(modelId);
    setOpen(false);
  };

  const cycleEffort = (event: MouseEvent) => {
    event.stopPropagation();
    const index = EFFORT_LEVELS.indexOf(currentEffort);
    const next = EFFORT_LEVELS[(index + 1) % EFFORT_LEVELS.length];
    if (next) onEffortChange(next);
  };

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select model"
        title={selectedMode ? MODEL_MODES[selectedMode].description : undefined}
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-1 rounded-xl px-2 py-1 text-xs text-foreground-secondary transition-colors hover:bg-surface-3 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="font-medium text-foreground">{activeName}</span>
        <span className="text-muted">{EFFORT_LABEL[currentEffort]}</span>
        <ChevronDown className="size-3 text-muted" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute right-0 bottom-full z-50 mb-2 w-76 rounded-2xl border border-border bg-surface/95 p-1.5 shadow-2xl shadow-black/90 backdrop-blur-md sm:w-80"
            onKeyDown={(event) => {
              if (event.key === "Escape") setOpen(false);
            }}
          >
            <div role="listbox" aria-label="Mode" className="space-y-0.5">
              {MODEL_MODE_IDS.map((mode) => (
                <ModelOptionRow
                  key={mode}
                  item={MODEL_MODES[mode]}
                  isSelected={selectedMode === mode}
                  isLocked={!canUseModel(plan, mode)}
                  onSelect={() => select(mode)}
                />
              ))}
            </div>
            <div className="my-1 border-t border-border-soft" />
            <EffortRow effort={currentEffort} onCycle={cycleEffort} />
          </div>
        </>
      )}
    </div>
  );
}
