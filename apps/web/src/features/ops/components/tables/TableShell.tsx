import type { ReactNode } from "react";

export function TableShell({
  title,
  footnote,
  columns,
  children,
}: {
  title: string;
  footnote: string;
  columns: readonly string[];
  children: ReactNode;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-sm font-medium">{title}</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="text-xs text-muted">
              {columns.map((column) => (
                <th key={column} className="border-b border-border px-2 py-2 font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      <p className="mt-3 text-center text-[11px] text-muted">{footnote}</p>
    </section>
  );
}

export function StatusChip({ label, tone }: { label: string; tone: "ok" | "warn" | "neutral" }) {
  const className =
    tone === "ok"
      ? "border-success/30 text-success"
      : tone === "warn"
        ? "border-danger/30 text-danger"
        : "border-border text-muted";
  return (
    <span className={`inline-flex rounded border px-1.5 py-0.5 font-mono text-[11px] ${className}`}>
      {label}
    </span>
  );
}
