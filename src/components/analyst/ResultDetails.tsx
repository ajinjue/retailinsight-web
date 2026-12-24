import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDatasetVersions } from "@/hooks/use-datasets";
import { columnHeading, metricLabel, toolLabel, type PresentedResult } from "@/lib/analyst-result";
import { formatRowCount } from "@/lib/analyst-chart-format";
import { DerivedNotes } from "@/components/data/DerivedNotes";

const WARNING_TEXT: Record<string, string> = {
  partial_period: "This period is not complete yet.",
  empty_period: "There is no data in this period.",
  unknown_time_zone: "The business time zone was not recognised, so a default was used.",
  zero_base: "A percentage change can't be shown because the earlier value is zero.",
  not_causation: "Moving together does not mean one causes the other.",
  constant_values: "All values are the same.",
  too_few_values: "There are too few values for a reliable result.",
  truncated: "Only part of the result is shown.",
  missing_values: "Some rows had missing values.",
  derived_blank: "Some rows have no value for this column and are not included.",
};
const OPERATIONS: Record<string, string> = {
  eq: "is", neq: "is not", in: "is one of", not_in: "is not one of", gt: "is greater than",
  gte: "is at least", lt: "is less than", lte: "is at most", between: "is between", contains: "contains",
};

function filterValue(value: boolean | number | string | (boolean | number | string)[]): string {
  return Array.isArray(value) ? value.map(String).join(", ") : String(value);
}

export function ResultDetails({ result }: { result: PresentedResult }) {
  const [open, setOpen] = useState(false);
  const versions = useDatasetVersions(result.dataset_id ?? "", open);
  const version = versions.data?.find((item) => item.id === result.dataset_version_id);
  const versionText = !result.dataset_version_id ? "Not supplied" : !result.dataset_id ? "Unavailable" : versions.isPending ? "Loading…"
    : versions.isError ? "Unavailable" : version ? `v${version.version_no}` : "Not found";
  const metric = metricLabel(result) ?? "Not supplied";
  const undatedNote = result.display.undated_note?.trim() ? result.display.undated_note : null;
  // The undated note under "Rows used" is this warning's text, so it is not listed again.
  const warnings = result.warnings.filter((warning) => warning.code !== "undated_rows");
  return (
    <div>
      <Button type="button" variant="ghost" size="sm" className="-ml-3" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        How this was calculated<ChevronDown className={open ? "rotate-180" : ""} aria-hidden />
      </Button>
      {open ? <div className="rounded-md bg-muted/40 p-4 text-sm">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs font-medium text-muted-foreground">Tool</dt><dd className="mt-1">{toolLabel(result.tool_name)}</dd></div>
          <div><dt className="text-xs font-medium text-muted-foreground">Metric</dt><dd className="mt-1">{metric}</dd></div>
          <div><dt className="text-xs font-medium text-muted-foreground">Date range</dt><dd className="mt-1">{result.display.date_range ?? (result.date_range ? `${result.date_range.start} to ${result.date_range.end}` : "Not supplied")}</dd></div>
          <div><dt className="text-xs font-medium text-muted-foreground">Dataset version</dt><dd className="mt-1">{versionText}</dd></div>
          <div><dt className="text-xs font-medium text-muted-foreground">Rows used</dt><dd className="mt-1">{formatRowCount(result.row_count_used, result.display.locale)}</dd>
            {undatedNote ? <dd className="mt-0.5 text-xs text-muted-foreground">{undatedNote}</dd> : null}
            {result.display.derived_notes.length > 0 ? <dd className="mt-1"><DerivedNotes notes={result.display.derived_notes} /></dd> : null}</div>
        </dl>
        <div className="mt-4"><h4 className="text-xs font-medium text-muted-foreground">Filters</h4>
          {result.filters.length ? <ul className="mt-1 list-disc space-y-1 pl-5">{result.filters.map((filter, index) => <li key={index}>{columnHeading(filter.column)} {OPERATIONS[filter.op] ?? filter.op} {filterValue(filter.value)}</li>)}</ul> : <p className="mt-1">None</p>}
        </div>
        <div className="mt-4"><h4 className="text-xs font-medium text-muted-foreground">Warnings</h4>
          {warnings.length ? <ul className="mt-1 space-y-2">{warnings.map((warning, index) => <li key={index}>
            <p>{WARNING_TEXT[warning.code] ?? "Note about this result."}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{[
              warning.column ? `Column: ${warning.column}` : null,
              typeof warning.count === "number" ? `Count: ${warning.count}` : null,
              warning.start || warning.end ? `Dates: ${warning.start ?? "—"} to ${warning.end ?? "—"}` : null,
              warning.time_zone ? `Time zone: ${warning.time_zone}` : null,
            ].filter(Boolean).join(" · ")}</p>
          </li>)}</ul> : <p className="mt-1">None</p>}
        </div>
        {versions.isError ? <Button variant="outline" size="sm" className="mt-3" onClick={() => void versions.refetch()}>Retry version lookup</Button> : null}
      </div> : null}
    </div>
  );
}
