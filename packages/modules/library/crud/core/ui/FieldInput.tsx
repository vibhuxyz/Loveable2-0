"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FieldDescriptor } from "../describe";

export type FieldValue = string | boolean;

const INPUT_TYPES = { String: "text", Int: "number", DateTime: "datetime-local", Boolean: "checkbox" } as const;

export function FieldInput({ field, value, onChange }: { field: FieldDescriptor; value: FieldValue; onChange: (value: FieldValue) => void }) {
  const id = `field-${field.name}`;
  if (field.type === "Boolean") {
    return (
      <div className="flex items-center gap-3">
        <input id={id} type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} className="size-5 accent-primary" />
        <Label htmlFor={id}>{field.label}</Label>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{field.label}</Label>
      {field.options ? (
        <Select value={String(value) || undefined} onValueChange={onChange} required={field.required}>
          <SelectTrigger id={id} className="h-12 w-full rounded-2xl">
            <SelectValue placeholder="Choose…" />
          </SelectTrigger>
          <SelectContent>
            {field.options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <Input
          id={id}
          type={INPUT_TYPES[field.type]}
          value={String(value)}
          required={field.required}
          min={field.min}
          max={field.max}
          maxLength={field.maxLength}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 rounded-2xl"
        />
      )}
    </div>
  );
}
