import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DateReading } from "@/lib/api/client";

/** Up to five values read both ways, exactly as the API displays them. */
export function CleanDateReadings({ readings }: { readings: DateReading[] }) {
  if (readings.length === 0) return null;
  return (
    <div className="max-w-md rounded-md border border-border">
      <Table scrollLabel="Example dates read day first and month first">
        <caption className="sr-only">Example dates read day first and month first</caption>
        <TableHeader>
          <TableRow>
            {["Value", "Day first", "Month first"].map((h) => <TableHead key={h} scope="col" className="h-8 whitespace-nowrap text-xs">{h}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {readings.slice(0, 5).map((r, i) => (
            <TableRow key={i}>
              <TableCell className="py-1.5 text-xs">{r.value}</TableCell>
              <TableCell className="py-1.5 text-xs">{r.day_first_display ?? r.day_first}</TableCell>
              <TableCell className="py-1.5 text-xs">{r.month_first_display ?? r.month_first}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
