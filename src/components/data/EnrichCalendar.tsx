import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AddedColumn, CalendarCounts } from "@/lib/api/client";
import { calendarNotes, calendarPlace } from "@/lib/enrich";

interface Props {
  calendar: CalendarCounts;
  addedColumns?: AddedColumn[] | undefined;
  caption?: string;
}

export function EnrichCalendar({ calendar, addedColumns, caption = "Public holidays in the data's dates" }: Props) {
  const holidays = calendar.holidays ?? [];
  const notes = calendarNotes(calendar, addedColumns);
  return (
    <div className="mt-2 space-y-2">
      <p className="text-xs text-muted-foreground">
        Holidays for {calendarPlace(calendar)} ({calendar.holiday_count} in your data's dates)
      </p>
      {holidays.length > 0 ? (
        <div className="max-w-full overflow-x-auto rounded-md border border-border" tabIndex={0} aria-label="Scrollable holiday list">
          <Table>
            <caption className="sr-only">{caption}</caption>
            <TableHeader><TableRow><TableHead scope="col">Date</TableHead><TableHead scope="col">Holiday</TableHead></TableRow></TableHeader>
            <TableBody>{holidays.map((holiday, index) => (
              <TableRow key={`${holiday.date}-${index}`}>
                <TableCell className="whitespace-nowrap">{holiday.date_display ?? holiday.date}</TableCell>
                <TableCell>{holiday.name_display ?? holiday.name}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </div>
      ) : null}
      {notes.map((note, index) => <p key={index} className="break-words text-xs text-muted-foreground">{note}</p>)}
    </div>
  );
}
