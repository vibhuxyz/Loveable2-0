import { AudioLines, Paperclip } from "lucide-react";
import type { EffortLevel } from "@repo/contracts";
import { ModelSelect } from "@/features/workspace/components/model-select";
import {
  PROMPT_QUALITY_LABEL,
  PROMPT_QUALITY_TONE,
  type PromptQuality,
} from "../utils/evaluatePrompt";
import { Badge } from "@/shared/components/ui/Badge";
import { SubmitButton } from "./SubmitButton";

export function ChatInputControls({
  running,
  canSubmit,
  quality,
  enhancedSuccess,
  enhanceError,
  model,
  effort,
  onAttachClick,
  onModelChange,
  onEffortChange,
  onSubmit,
  onStop,
}: {
  running: boolean;
  canSubmit: boolean;
  quality: PromptQuality;
  enhancedSuccess: boolean;
  enhanceError: string | null;
  model: string | undefined;
  effort: EffortLevel | undefined;
  onAttachClick: () => void;
  onModelChange: (model: string) => void;
  onEffortChange: (effort: EffortLevel) => void;
  onSubmit: () => void;
  onStop: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-soft/40 pt-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onAttachClick}
          aria-label="Attach a file"
          title="Add reference image or PDF document"
          className="grid size-7 cursor-pointer place-items-center rounded-lg border border-border-soft bg-surface text-muted transition-colors hover:border-lime/60 hover:text-foreground active:scale-95"
        >
          <Paperclip className="size-3.5" />
        </button>

        <button
          type="button"
          disabled
          aria-label="Voice prompt"
          title="Voice prompt"
          className="grid size-7 cursor-not-allowed place-items-center rounded-lg border border-border-soft bg-surface text-muted opacity-60"
        >
          <AudioLines className="size-3.5" />
        </button>

        {quality && !running && (
          <Badge tone={PROMPT_QUALITY_TONE[quality]}>{PROMPT_QUALITY_LABEL[quality]}</Badge>
        )}
        {enhancedSuccess && !quality && <Badge tone="success">Enhanced</Badge>}
        {enhanceError && <span className="truncate text-[11px] text-danger">{enhanceError}</span>}
      </div>

      <div className="flex items-center gap-2">
        {model && (
          <ModelSelect
            value={model}
            effort={effort}
            disabled={running}
            onChange={onModelChange}
            onEffortChange={onEffortChange}
          />
        )}

        <SubmitButton
          running={running}
          disabled={!canSubmit}
          onSubmit={onSubmit}
          onStop={onStop}
        />
      </div>
    </div>
  );
}
