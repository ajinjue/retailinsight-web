import { SaveInsightButton } from "@/components/insights/SaveInsightButton";
import { AnswerRating } from "./AnswerRating";
import { ExportCsvButton } from "./ExportCsvButton";
import { OutlierDataTables } from "./OutlierDataTables";
import { ResultChart } from "./ResultChart";
import { ResultDetails } from "./ResultDetails";
import { ViewDataToggle } from "./ViewDataToggle";
import { hasDrawableChart, hasSingleAnswerRow, resultTableHeadings, resultTitle, unitLabel } from "@/lib/analyst-result";
import { focusTables, outlierTable, outlierView, primaryOutlierTable } from "@/lib/analyst-outlier";
import type { QuestionResponse } from "@/lib/api/client";

export function AnswerResult({ response, readOnly = false, exportRunId }: { response: QuestionResponse; readOnly?: boolean; exportRunId?: string | null }) {
  const result = response.result;
  if (!result) return null;
  const table = result.display.table;
  const unit = unitLabel(result);
  const outlier = outlierView(result);
  const focus = outlier ? focusTables(result, outlier) : null;
  const singleRow = result.status === "ok" && hasSingleAnswerRow(result);
  const shown = outlier ? singleRow ? primaryOutlierTable(result, outlier) : outlierTable(result, outlier) : null;
  const availableTable = shown ?? table;
  const headings = shown?.headings ?? resultTableHeadings(result);
  const compared = outlier?.focus && outlier.baselineText ? `Compared with ${outlier.baselineText}` : null;
  const subtitle = [unit, result.display.date_range, compared].filter(Boolean).join(" · ");
  const hasTable = result.status === "ok" && (!!(focus && outlier) || !!availableTable || !!result.display.kpi);
  const tableIsPrimary = !singleRow && (result.chart_spec.type === "table" || !hasDrawableChart(result));
  const csvRunId = exportRunId === undefined ? response.analysis_run_id : exportRunId;
  const actions = <>{!readOnly && response.kind === "answer" ? <SaveInsightButton runId={response.analysis_run_id} headline={response.answer?.headline ?? ""} /> : null}
    {csvRunId ? <ExportCsvButton runId={csvRunId} enabled={hasTable} /> : null}</>;
  return (
    <section aria-label="Analysis result" className="mt-3 space-y-4 rounded-lg border border-border bg-card p-4">
      <div>
        <h3 className="font-semibold text-foreground">{resultTitle(result)}</h3>
        {subtitle ? <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      {result.status === "empty" ? <p className="rounded-md bg-muted/50 p-4 text-sm text-muted-foreground">No rows matched this question.</p> : singleRow ? null : <ResultChart response={response} />}
      {result.status === "ok" && focus && outlier && !tableIsPrimary ? <ViewDataToggle><OutlierDataTables asked={focus.asked} earlier={focus.earlier} unitPlural={outlier.unitPlural} /></ViewDataToggle>
        : result.status === "ok" && availableTable && !tableIsPrimary ? <ViewDataToggle table={availableTable} headings={headings} total={response.table_rows_total ?? null} locale={result.display.locale} /> : null}
      <ResultDetails result={result} />
      <div className="border-t border-border pt-3">
        {readOnly ? <div className="flex flex-wrap gap-2">{actions}</div> : <AnswerRating runId={response.analysis_run_id}>{actions}</AnswerRating>}
      </div>
    </section>
  );
}
