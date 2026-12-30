import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ExampleRow } from "@/lib/api/client";
import { visibleSpaces } from "@/lib/prepare";

type Cell = string | number | boolean | null | undefined;
const text = (v: Cell) => (v === null || v === undefined ? "(empty)" : typeof v === "string" ? visibleSpaces(v) : String(v));

/** Values are the API's own, shown as plain text; long cells are cut with an ellipsis and shown in full on hover. */
function Value({ value }: { value: string }) {
  return <span title={value} className="block max-w-[16rem] truncate">{value}</span>;
}

export function CleanExampleTable({ caption, columns, examples, removedNote, emptyLabel = "(empty)" }: { caption: string; columns: string[]; examples: ExampleRow[]; removedNote?: string | undefined; emptyLabel?: string }) {
  if (examples.length === 0) return null;
  const cellText = (value: Cell) => value === null || value === undefined ? emptyLabel : text(value);
  return (
    <div className="rounded-md border border-border">
      <Table scrollLabel={caption}>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="whitespace-nowrap">Row</TableHead>
            {columns.map((name, i) => <TableHead key={i} scope="col" className="whitespace-nowrap">{name}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {examples.map((row, r) => (
            <TableRow key={r}>
              <TableCell className="whitespace-nowrap align-top">
                {row.row_number}
                {row.after === null ? (
                  <span className="block text-xs text-muted-foreground">
                    {row.duplicate_of != null ? `Removed: same as row ${row.duplicate_of}` : removedNote ?? "Removed"}
                  </span>
                ) : null}
              </TableCell>
              {columns.map((_, c) => {
                const before = row.before[c];
                const after = row.after?.[c];
                const value = row.after === null || before === after ? cellText(before) : `${cellText(before)} → ${cellText(after)}`;
                return <TableCell key={c} className="align-top"><Value value={value} /></TableCell>;
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
