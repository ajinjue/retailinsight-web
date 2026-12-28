import { CartesianResultChart } from "./CartesianResultChart";
import { DonutResultChart } from "./DonutResultChart";
import { KpiResult } from "./KpiResult";
import { OutlierResultChart } from "./OutlierResultChart";
import { ResultTable } from "./ResultTable";
import { chartSummary, columnHeading, getChartRows, getScatterRows, hasDrawableChart, resultTableHeadings, resultXLabel, resultYLabel } from "@/lib/analyst-result";
import { outlierView, primaryOutlierTable } from "@/lib/analyst-outlier";
import type { QuestionResponse } from "@/lib/api/client";

export function ResultChart({ response }: { response: QuestionResponse }) {
  const result = response.result;
  if (!result) return null;
  const table = result.display.table;
  const summary = chartSummary(result);
  const type = result.chart_spec.type;

  if (type === "kpi" && result.display.kpi) return <KpiResult kpi={result.display.kpi} />;
  if (type === "scatter") {
    const rows = getScatterRows(result);
    if (rows) return (
      <div>
        <CartesianResultChart rows={rows} spec={result.chart_spec} summary={summary} toolName={result.tool_name} grouping={result.grouping} />
        {Object.keys(result.display.values).length ? <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {Object.entries(result.display.values).map(([key, value]) => <div key={key} className="flex gap-2">
            <dt className="text-muted-foreground">{columnHeading(key)}:</dt><dd className="font-medium">{value}</dd>
          </div>)}
        </dl> : null}
      </div>
    );
  }
  const outlier = outlierView(result);
  const rows = !hasDrawableChart(result) ? null : outlier ? outlier.rows : getChartRows(result);
  if (rows && type === "donut") return <DonutResultChart rows={rows} spec={result.chart_spec} summary={summary} yTitle={resultYLabel(result)} />;
  if (rows && outlier && type === "line") return <OutlierResultChart rows={rows} spec={result.chart_spec} summary={summary} view={outlier} grouping={result.grouping} />;
  if (rows && (type === "line" || type === "bar")) {
    return <CartesianResultChart rows={rows} spec={result.chart_spec} summary={summary} toolName={result.tool_name} grouping={result.grouping} xTitle={outlier?.xLabel ?? resultXLabel(result)} yTitle={resultYLabel(result)} />;
  }
  const shown = outlier ? primaryOutlierTable(result, outlier) : null;
  if (shown) return <ResultTable table={shown} headings={shown.headings} total={response.table_rows_total ?? null} locale={result.display.locale} />;
  if (table) return <ResultTable table={table} headings={resultTableHeadings(result)} total={response.table_rows_total ?? null} locale={result.display.locale} />;
  return <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">No result rows are available.</p>;
}

