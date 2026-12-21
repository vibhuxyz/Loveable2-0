interface AnnualSwitchProps {
  name: string;
  isAnnual: boolean;
  onToggle: () => void;
}

export function AnnualSwitch({ name, isAnnual, onToggle }: AnnualSwitchProps) {
  return (
    <button type="button" role="switch" aria-label={`Annual pricing for ${name}`} aria-checked={isAnnual}
      onClick={onToggle} className="group flex min-h-10 cursor-pointer items-center gap-2 rounded-lg text-xs font-medium text-stone-600 focus-visible:outline-2 focus-visible:outline-offset-4">
      Annual
      <span className="flex h-5 w-9 items-center rounded-full bg-stone-600 p-0.5 group-aria-checked:bg-violet-800">
        <span className="size-4 rounded-full bg-white shadow-sm group-aria-checked:translate-x-4 motion-safe:transition-transform" />
      </span>
    </button>
  );
}
