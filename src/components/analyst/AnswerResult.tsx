import { Bookmark, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OutlierDataTables } from "./OutlierDataTables";
import { ResultChart } from "./ResultChart";
import { ResultDetails } from "./ResultDetails";
import { ViewDataToggle } from "./ViewDataToggle";
import { hasDrawableChart, resultTableHeadings, resultTitle, unitLabel } from "@/lib/analyst-result";
import { focusTables, outlierTable, outlierView } from "@/lib/analyst-outlier";
import type { QuestionResponse } from "@/lib/api/client";

export function AnswerResult({ response }: { response: QuestionResponse }) {
  const result = response.result;
  if (!result) return null;
  const table = result.display.table;
  const unit = unitLabel(result);
  const outlier = outlierView(result);
  const focus = outlier ? focusTables(result, outlier) : null;
  const shown = outlier ? outlierTable(result, outlier) : null;
  const headings = shown?.headings ?? resultTableHeadings(result);
  const compared = outlier?.focus && outlier.baselineText ? `Compared with ${outlier.baselineText}` : null;
  const subtitle = [unit, result.display.date_range, compared].filter(Boolean).join(" · ");
  const tableIsPrimary = result.chart_spec.type === "table" || !hasDrawableChart(result);
  return (
    <section aria-label="Analysis result" className="mt-3 space-y-4 rounded-lg border border-border bg-card p-4">
      <div>
        <h3 className="font-semibold text-foreground">{resultTitle(result)}</h3>
        {subtitle ? <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      {result.status === "empty" ? <p className="rounded-md bg-muted/50 p-4 text-sm text-muted-foreground">No rows matched this question.</p> : <ResultChart response={response} />}
      {result.status === "ok" && focus && outlier ? <ViewDataToggle><OutlierDataTables asked={focus.asked} earlier={focus.earlier} unitPlural={outlier.unitPlural} /></ViewDataToggle>
        : result.status === "ok" && table && !tableIsPrimary ? <ViewDataToggle table={shown ?? table} headings={headings} total={response.table_rows_total ?? null} /> : null}
      <ResultDetails result={result} />
      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        <Button type="button" variant="outline" size="sm" disabled title="Coming soon"><Bookmark aria-hidden />Save as insight</Button>
        <Button type="button" variant="outline" size="sm" disabled title="Coming soon"><Download aria-hidden />Export CSV</Button>
      </div>
    </section>
  );
}
