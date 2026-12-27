import { Cell, Pie, PieChart } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { ChartPointTooltip } from "./ChartPointTooltip";
import { columnHeading, type ChartRow } from "@/lib/analyst-result";
import type { PresentedChartSpec } from "@/lib/api/client";

const COLOURS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const config = { series: { label: "Value", color: "var(--chart-2)" } } satisfies ChartConfig;

interface Props {
  rows: ChartRow[];
  spec: PresentedChartSpec;
  summary: string;
  yTitle?: string | null;
}

export function DonutResultChart({ rows, spec, summary, yTitle }: Props) {
  const x = spec.x ?? "key";
  const y = spec.y ?? "value";
  return (
    <div>
      <ChartContainer config={config} className="h-72 w-full" role="img" aria-label={summary}>
        <PieChart accessibilityLayer>
          <ChartTooltip content={<ChartPointTooltip valueTitle={yTitle ?? columnHeading(y)} />} />
          <Pie data={rows} dataKey={y} nameKey={x} innerRadius="52%" outerRadius="78%" paddingAngle={2} stroke="var(--background)" strokeWidth={2} isAnimationActive={false}>
            {rows.map((row, index) => <Cell key={`${String(row[x])}-${index}`} fill={COLOURS[index % COLOURS.length] ?? COLOURS[0]} />)}
          </Pie>
        </PieChart>
      </ChartContainer>
      <ul className="mt-2 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2" aria-label={`${columnHeading(x)} legend`}>
        {rows.map((row, index) => <li key={`${String(row[x])}-legend-${index}`} className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: COLOURS[index % COLOURS.length] ?? COLOURS[0] }} aria-hidden />
          <span className="break-words">{typeof row[x] === "string" || typeof row[x] === "number" ? String(row[x]) : "—"}</span>
        </li>)}
      </ul>
    </div>
  );
}
