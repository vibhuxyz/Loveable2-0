import { Sparkles } from "lucide-react";
import { AVAILABLE_MODELS, MODEL_MODES } from "@repo/contracts";

const BEST_MODE_MODELS = [
  { id: "openrouter/anthropic/claude-opus-5.5", role: "Planning, pages and sign-in" },
  { id: "openrouter/openai/gpt-6.2-sol", role: "Payments, APIs and code" },
  { id: "openrouter/anthropic/claude-sonnet-5.5", role: "Database and testing" },
] as const;

const MODEL_NAMES = new Map(AVAILABLE_MODELS.map((model) => [model.id, model.name]));

export function PlanModelsBox() {
  return (
    <div className="mt-2 rounded-xl border border-border bg-surface p-3 text-xs">
      <div className="flex items-center gap-1.5 font-bold text-foreground">
        <Sparkles className="size-3.5 text-blue-bright" />
        {MODEL_MODES.best.name} models included
      </div>
      <ul className="mt-2 space-y-1.5">
        {BEST_MODE_MODELS.map(({ id, role }) => (
          <li key={id} className="flex items-center justify-between gap-3">
            <span className="font-semibold text-foreground">{MODEL_NAMES.get(id) ?? id}</span>
            <span className="text-right text-foreground-secondary">{role}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
