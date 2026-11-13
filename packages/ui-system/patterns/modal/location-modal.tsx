"use client";

import { CircleCheck, House, Navigation, Pencil, Search, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface LocationModalProps {
  placeholder: string;
  checkLabel: string;
  detectLabel: string;
  searchLabel: string;
  savedHeading: string;
  addresses: readonly { label: string; address: string; isSelected?: boolean }[];
  viewAll?: { label: string; href: string };
}

export function LocationModal({ placeholder, checkLabel, detectLabel, searchLabel, savedHeading, addresses, viewAll }: LocationModalProps) {
  const inputId = useId();
  const [code, setCode] = useState("");
  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-3">
        <div className="flex-1">
          <Label htmlFor={inputId} className="sr-only">{placeholder}</Label>
          <Input id={inputId} value={code} inputMode="numeric" placeholder={placeholder} onChange={(event) => setCode(event.target.value)} className="h-12 rounded-xl text-base" />
        </div>
        <Button size="lg" disabled={code.trim().length === 0} className="h-12 rounded-xl">{checkLabel}</Button>
      </div>
      <div className="flex items-center gap-3">
        <Button size="lg" className="h-12 flex-1 rounded-xl bg-success text-primary-foreground hover:bg-success/90">
          <Navigation aria-hidden="true" />{detectLabel}
        </Button>
        <span className="text-sm text-muted-foreground" aria-hidden="true">OR</span>
        <Button variant="outline" size="lg" className="h-12 flex-1 rounded-xl">
          <Search aria-hidden="true" />{searchLabel}
        </Button>
      </div>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground">{savedHeading}</h3>
        {viewAll && (
          <Button asChild variant="link" className="h-auto p-0 font-semibold">
            <a href={viewAll.href}>{viewAll.label}</a>
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {addresses.map((address) => (
          <li key={address.label + address.address} className={`flex gap-4 rounded-2xl border p-4 ${address.isSelected ? "border-success bg-success/5" : "border-border"}`}>
            <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success"><House className="size-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-semibold text-foreground">{address.label}{address.isSelected && <CircleCheck aria-label="Selected" className="size-4 text-success" />}</p>
              <p className="text-sm text-muted-foreground">{address.address}</p>
              <div className="mt-3 flex gap-2">
                <Button variant="outline" size="icon" aria-label={`Edit ${address.label}`} className="size-8 rounded-full"><Pencil aria-hidden="true" className="size-3.5" /></Button>
                <Button variant="outline" size="icon" aria-label={`Delete ${address.label}`} className="size-8 rounded-full"><Trash2 aria-hidden="true" className="size-3.5" /></Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
