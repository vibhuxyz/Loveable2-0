import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/components/ui/utils";

const CONTROL_CLASS =
  "w-full rounded-xl border border-input bg-background px-4 text-base text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/30";

interface FieldFrameProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, children }: FieldFrameProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="text-sm text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

export interface TextFieldProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  hint?: string;
  error?: string;
  icon?: ReactNode;
}

export function TextField({ label, hint, error, icon, type, className, ...props }: TextFieldProps) {
  const id = useId();
  const [isRevealed, setIsRevealed] = useState(false);
  const isPassword = type === "password";
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error}>
      <div className="relative">
        {icon && (
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground [&_svg]:size-4">
            {icon}
          </span>
        )}
        <input
          id={id}
          type={isPassword && isRevealed ? "text" : type}
          aria-invalid={error ? true : undefined}
          className={cn(CONTROL_CLASS, "h-12", icon && "pl-11", isPassword && "pr-16", className)}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            aria-pressed={isRevealed}
            onClick={() => setIsRevealed((current) => !current)}
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {isRevealed ? "Hide" : "Show"}
          </button>
        )}
      </div>
    </Field>
  );
}

export interface TextareaProps extends Omit<ComponentProps<"textarea">, "id"> {
  label: string;
  hint?: string;
  error?: string;
}

export function Textarea({ label, hint, error, className, rows = 5, ...props }: TextareaProps) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        className={cn(CONTROL_CLASS, "resize-y py-3", className)}
        {...props}
      />
    </Field>
  );
}


export interface ChoiceOption {
  value: string;
  label: string;
}

export interface ChoiceGroupProps {
  legend: string;
  name: string;
  mode: "radio" | "checkbox";
  options: readonly ChoiceOption[];
  hasTwoColumns?: boolean;
  isRequired?: boolean;
  defaultValue?: string;
}

export function ChoiceGroup({ legend, name, mode, options, hasTwoColumns = false, isRequired = false, defaultValue }: ChoiceGroupProps) {
  const isRadio = mode === "radio";
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium text-foreground">{legend}</legend>
      <div className={cn("grid gap-x-4 gap-y-3", hasTwoColumns && "sm:grid-cols-2")}>
        {options.map((option, index) => (
          <label key={option.value} className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
            <input
              type={mode}
              name={name}
              value={option.value}
              defaultChecked={option.value === defaultValue}
              required={isRadio && isRequired && index === 0}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                "grid size-5 shrink-0 place-items-center border border-input bg-background transition-colors after:size-2 after:scale-0 after:bg-primary-foreground after:transition-transform peer-checked:border-primary peer-checked:bg-primary peer-checked:after:scale-100 peer-focus-visible:ring-2 peer-focus-visible:ring-ring/40",
                isRadio ? "rounded-full after:rounded-full" : "rounded-md after:rounded-xs",
              )}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
