import type { BandCounts, MoneyCounts } from "@/lib/api/client";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function EnrichMoneyDetails({ money, bands, locale }: { money?: MoneyCounts | null | undefined; bands?: BandCounts | null | undefined; locale: string }) {
  return <div className="space-y-2 text-xs text-muted-foreground">
    {money ? <>
      <p className="whitespace-pre-wrap break-words">{money.formula_display}</p>
      {money.assumption ? <p className="whitespace-pre-wrap break-words">{money.assumption}</p> : null}
      {money.notes?.map((note, i) => <p key={i} className="whitespace-pre-wrap break-words">{note}</p>)}
    </> : null}
    {bands ? <>
      <Table scrollLabel="Value bands">
        <caption className="sr-only">Value bands</caption>
        <TableHeader><TableRow><TableHead scope="col">Band</TableHead><TableHead scope="col">Rows</TableHead></TableRow></TableHeader>
        <TableBody>{bands.bands.map((band, i) => <TableRow key={i}><TableCell>{band.label}</TableCell><TableCell>{formatRowCount(band.rows, locale)}</TableCell></TableRow>)}</TableBody>
      </Table>
      {bands.notes?.map((note, i) => <p key={i} className="whitespace-pre-wrap break-words">{note}</p>)}
    </> : null}
  </div>;
}