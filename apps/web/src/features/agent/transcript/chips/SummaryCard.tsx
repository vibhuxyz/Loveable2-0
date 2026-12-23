export function SummaryCard({
  title,
  bullets,
  note,
}: {
  title: string;
  bullets: readonly string[];
  note?: string;
}) {
  return (
    <div className="max-w-xl space-y-3">
      <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
      {bullets.length > 0 && (
        <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-foreground-secondary">
          {bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
        </ul>
      )}
      {note ? <p className="text-[13px] leading-relaxed text-foreground-secondary">Note: {note}</p> : null}
    </div>
  );
}
