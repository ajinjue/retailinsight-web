import type { AddedColumn, CalendarCounts } from "@/lib/api/client";

export const isEnrichment = (operation: string) => operation === "add_date_parts" || operation === "add_calendar_features";

export const isRefresh = (columns: AddedColumn[] | null | undefined) =>
  !!columns?.length && columns.every((column) => column.replaces);

export function renameNote(column: AddedColumn): string | null {
  return column.renamed && !column.replaces
    ? `${column.output} is added as ${column.name}: your file already has a column called ${column.output}.`
    : null;
}

export function renameNotes(columns: AddedColumn[] | null | undefined): string[] {
  return (columns ?? []).map(renameNote).filter((note): note is string => note !== null);
}

/** Calendar notes that repeat a renamed-column sentence are shown only once. */
export function calendarNotes(calendar: CalendarCounts, columns: AddedColumn[] | null | undefined): string[] {
  const repeated = new Set(renameNotes(columns));
  return (calendar.notes ?? []).filter((note) => !repeated.has(note));
}

export function calendarPlace(calendar: CalendarCounts): string {
  return `${calendar.country_name}${calendar.region_name ? `, ${calendar.region_name}` : ""}`;
}
