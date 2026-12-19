import { useId } from "react";
import { cn } from "@/shared/lib/cn";

const L_PATH = "M22 16v26a6 6 0 0 0 6 6h16";
const SPARK_PATH = "M44 13.5l1.7 4.8 4.8 1.7-4.8 1.7-1.7 4.8-1.7-4.8-4.8-1.7 4.8-1.7z";

export function BrandMark({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--color-brand-from)" }} />
          <stop offset="0.55" style={{ stopColor: "var(--color-brand-via)" }} />
          <stop offset="1" style={{ stopColor: "var(--color-brand-to)" }} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />
      <path d={L_PATH} fill="none" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={SPARK_PATH} fill="white" />
    </svg>
  );
}
