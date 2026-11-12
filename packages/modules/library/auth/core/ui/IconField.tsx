"use client";

import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useId, useState } from "react";

export interface IconFieldProps {
  readonly name: string;
  readonly label: string;
  readonly type: "email" | "password";
  readonly autoComplete: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}

const FIELD_ICONS = { email: Mail, password: Lock } as const;

export function IconField({ name, label, type, autoComplete, value, onChange }: IconFieldProps) {
  const id = useId();
  const [isRevealed, setIsRevealed] = useState(false);
  const Icon = FIELD_ICONS[type];
  const hasToggle = type === "password";
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Icon aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        name={name}
        type={hasToggle && isRevealed ? "text" : type}
        autoComplete={autoComplete}
        placeholder={label}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-14 w-full rounded-2xl bg-muted pl-12 pr-12 text-base text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
      />
      {hasToggle && (
        <button
          type="button"
          onClick={() => setIsRevealed(!isRevealed)}
          aria-label={isRevealed ? "Hide password" : "Show password"}
          aria-pressed={isRevealed}
          className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {isRevealed ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
        </button>
      )}
    </div>
  );
}
