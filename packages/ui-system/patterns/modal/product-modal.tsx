"use client";

import { Minus, Plus, Star } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Media, type MediaImage } from "@/components/patterns/shared/media";

const MAX_STARS = 5;
const MINOR_DIGITS = 2;
const MONEY_FORMATS = new Map<string, Intl.NumberFormat>();

function formatMoney(amountMinor: number, currency: string): string {
  const format = MONEY_FORMATS.get(currency) ?? new Intl.NumberFormat("en", { style: "currency", currency });
  MONEY_FORMATS.set(currency, format);
  return format.format(amountMinor / 10 ** MINOR_DIGITS);
}

export interface ProductModalProps {
  title: string;
  image: MediaImage;
  eyebrow?: string;
  description: string;
  code?: string;
  rating?: number;
  ratingCount?: string;
  unitPriceMinor: number;
  currency: string;
  unitLabel?: string;
  options: readonly { label: string; choices: readonly string[] }[];
  addLabel: string;
  buyLabel: string;
}

export function ProductModal(props: ProductModalProps) {
  const { title, image, eyebrow, description, code, rating, ratingCount, unitPriceMinor, currency, unitLabel, options, addLabel, buyLabel } = props;
  const [quantity, setQuantity] = useState(1);
  const [choices, setChoices] = useState<Record<string, string>>(() => Object.fromEntries(options.map((option) => [option.label, option.choices[0] ?? ""])));
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
        <Media image={image} fill priority />
      </div>
      <div className="flex flex-col gap-3">
        {eyebrow && <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{eyebrow}</p>}
        <h3 className="text-2xl font-bold text-primary">{title}</h3>
        <p className="text-muted-foreground">{description}</p>
        {code && <p className="text-sm text-muted-foreground">Product Code: <span className="font-semibold text-foreground">{code}</span></p>}
        {rating !== undefined && (
          <p className="flex items-center gap-1 text-sm text-muted-foreground" aria-label={`${rating} out of ${MAX_STARS}`}>
            {Array.from({ length: MAX_STARS }, (_, index) => (
              <Star key={index} aria-hidden="true" className={`size-4 ${index < rating ? "fill-warning text-warning" : "text-border"}`} />
            ))}
            {ratingCount && <span className="ml-1">({ratingCount})</span>}
          </p>
        )}
        <p className="flex items-baseline gap-2">
          <span className="text-muted-foreground">Price:</span>
          <span className="text-2xl font-bold text-primary">{formatMoney(unitPriceMinor, currency)}</span>
          {unitLabel && <span className="text-sm text-muted-foreground">{unitLabel}</span>}
        </p>
        {options.map((option) => (
          <div key={option.label} className="flex flex-col gap-1.5">
            <Label>{option.label}</Label>
            <Select value={choices[option.label]} onValueChange={(value) => setChoices({ ...choices, [option.label]: value })}>
              <SelectTrigger className="h-11 w-full rounded-xl" aria-label={option.label}><SelectValue /></SelectTrigger>
              <SelectContent>{option.choices.map((choice) => <SelectItem key={choice} value={choice}>{choice}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        ))}
        <div className="mt-2 flex items-center justify-between border-t border-border pt-4">
          <div className="flex items-center gap-2 rounded-full border border-border px-2">
            <Button variant="ghost" size="icon" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)} className="size-8 rounded-full"><Minus aria-hidden="true" /></Button>
            <span className="min-w-8 text-center text-sm font-semibold" aria-live="polite">× {quantity}</span>
            <Button variant="ghost" size="icon" aria-label="Increase quantity" onClick={() => setQuantity(quantity + 1)} className="size-8 rounded-full"><Plus aria-hidden="true" /></Button>
          </div>
          <p className="text-right"><span className="block text-xs text-muted-foreground">Total payable</span><span className="text-xl font-bold text-foreground">{formatMoney(unitPriceMinor * quantity, currency)}</span></p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" size="lg" className="h-12 rounded-xl border-primary text-primary">{addLabel}</Button>
          <Button size="lg" className="h-12 rounded-xl">{buyLabel}</Button>
        </div>
      </div>
    </div>
  );
}
