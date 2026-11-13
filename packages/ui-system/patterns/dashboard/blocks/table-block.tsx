import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Cell, TableBlock } from "@/components/patterns/dashboard/types";
import { STATUS_TONE_CLASS } from "@/components/patterns/dashboard/tones";

function Avatar({ name, src }: { name: string; src?: string }) {
  if (src) return <img src={src} alt="" className="size-8 rounded-full object-cover" />;
  return <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">{name.slice(0, 1).toUpperCase()}</span>;
}

function CellView({ cell }: { cell: Cell | undefined }) {
  if (cell === undefined) return null;
  if (typeof cell === "string") return <>{cell}</>;
  return (
    <span className="flex items-center gap-3">
      <Avatar name={cell.text} src={cell.avatarSrc} />
      <span className="font-medium text-foreground">{cell.text}</span>
    </span>
  );
}

function cellText(cell: Cell | undefined): string {
  if (cell === undefined) return "";
  return typeof cell === "string" ? cell : cell.text;
}

export function TableView({ block }: { block: TableBlock }) {
  const { columns, rows, statusKey, statusTones, rowHrefKey } = block;
  return (
    <Card className="gap-4 rounded-3xl p-5">
      {(block.title || block.subtitle) && (
        <header>
          {block.title && <h3 className="text-lg font-semibold text-foreground">{block.title}</h3>}
          {block.subtitle && <p className="text-sm text-muted-foreground">{block.subtitle}</p>}
        </header>
      )}
      <Table>
        <TableHeader>
          <TableRow className="border-0 bg-muted/50 hover:bg-muted/50">
            {columns.map((column) => (
              <TableHead key={column.key} className="text-xs font-normal text-muted-foreground">{column.label}</TableHead>
            ))}
            {rowHrefKey && <TableHead className="w-12"><span className="sr-only">Open</span></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, rowIndex) => (
            <TableRow key={rowIndex} className="border-0">
              {columns.map((column) => {
                const cell = row[column.key];
                const tone = column.key === statusKey ? statusTones?.[cellText(cell)] : undefined;
                return (
                  <TableCell key={column.key} className="py-4 text-sm text-muted-foreground">
                    {tone ? <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_TONE_CLASS[tone]}`}>{cellText(cell)}</span> : <CellView cell={cell} />}
                  </TableCell>
                );
              })}
              {rowHrefKey && (
                <TableCell>
                  <Button asChild variant="outline" size="icon" className="size-8 rounded-lg" aria-label="Open record">
                    <a href={cellText(row[rowHrefKey])}><ArrowUpRight aria-hidden="true" /></a>
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
