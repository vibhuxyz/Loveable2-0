import { useId } from "react";
import { Database, ScanEye, ShieldCheck } from "lucide-react";

function Claude() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 fill-orange-400" aria-hidden>
      <path d="M14 1h3l.3 11 6-10 2.5 1.7-6.4 10L30 9l1 3-11 4 11 2.7-.7 3-10.7-3.2L28 26l-2 2-8-8 2.5 10.5-3 .5-1.9-10.5L11 31l-3-1 5.4-10.8L4 26l-1.8-2.5 10-6.2L1 18v-3l11 .4L2 10l1.5-2.5L14 14 7 4l2.5-1.5L15 12Z" />
    </svg>
  );
}

function OpenAI() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 stroke-emerald-400" fill="none" strokeWidth="2" aria-hidden>
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path key={angle} transform={`rotate(${angle} 16 16)`} d="M11.5 18.6V9.4a7.1 7.1 0 0 1 14-1.7" />
      ))}
    </svg>
  );
}

function Gemini() {
  const gradient = useId();
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      <defs>
        <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
          <stop className="text-rose-400" stopColor="currentColor" />
          <stop offset=".42" className="text-violet-400" stopColor="currentColor" />
          <stop offset=".72" className="text-blue-500" stopColor="currentColor" />
          <stop offset="1" className="text-cyan-300" stopColor="currentColor" />
        </linearGradient>
      </defs>
      <path fill={`url(#${gradient})`} d="M16 0Q18 14 32 16Q18 18 16 32Q14 18 0 16Q14 14 16 0Z" />
    </svg>
  );
}

const ICONS = {
  Build: Claude,
  Agent: OpenAI,
  Fast: Gemini,
  Database: Database,
  Design: ScanEye,
  Testing: ShieldCheck,
};

export function ModelIcon({ task }: { task: keyof typeof ICONS }) {
  const Icon = ICONS[task];
  return <Icon aria-hidden className="size-7" strokeWidth={1.8} />;
}
