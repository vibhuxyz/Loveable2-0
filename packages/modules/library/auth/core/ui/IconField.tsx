"use client";

import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Icon aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        name={name}
        type={hasToggle && isRevealed ? "text" : type}
        autoComplete={autoComplete}
        placeholder={label}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-14 rounded-2xl border-0 bg-muted pl-12 pr-12 text-base shadow-none md:text-base"
      />
      {hasToggle && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setIsRevealed(!isRevealed)}
          aria-label={isRevealed ? "Hide password" : "Show password"}
          aria-pressed={isRevealed}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full text-muted-foreground"
        >
          {isRevealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </Button>
      )}
    </div>
  );
}
