import { cn } from "@/shared/lib/cn";
import { BRAND_BASE_NAME, BRAND_VERSION } from "./constants";

export function BrandName({ className }: { className?: string }) {
  return (
    <span className={cn("font-serif tracking-tight", className)}>
      {BRAND_BASE_NAME}
      <span className="text-brand-from">{BRAND_VERSION}</span>
    </span>
  );
}
