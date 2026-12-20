import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { columnHeading } from "@/lib/analyst-result";
import type { ResultDisplay } from "@/lib/api/client";

interface Props {
  table: NonNullable<ResultDisplay["table"]>;
  total?: number | null;
  /** Column titles to show instead of the names derived from the column keys. */
  headings?: string[] | undefined;
  /** Locale of the result, used only for the row counts in the note. */
  locale?: string | undefined;
}

export function ResultTable({ table, total, headings, locale = "en-CA" }: Props) {
  const shown = table.rows.length;
  const count = (value: number) => formatRowCount(value, locale);
  return (
    <div>
      <div className="max-w-full overflow-x-auto rounded-md border border-border" tabIndex={0} aria-label="Scrollable result data">
        <Table className="min-w-max">
          <TableHeader><TableRow>{table.columns.map((column, index) => <TableHead key={column} className="whitespace-nowrap bg-muted/50">{headings?.[index] ?? columnHeading(column)}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{table.rows.map((row, rowIndex) => <TableRow key={rowIndex}>
            {row.map((cell, cellIndex) => <TableCell key={cellIndex} className="whitespace-pre-wrap">{cell}</TableCell>)}
          </TableRow>)}</TableBody>
        </Table>
      </div>
      {typeof total === "number" && total > shown ? <p className="mt-2 text-xs text-muted-foreground">Showing the first {count(shown)} of {count(total)} rows. Export CSV to get all {count(total)}.</p> : null}
    </div>
  );
}
