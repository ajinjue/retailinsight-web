import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { ChartPointTooltip } from "./ChartPointTooltip";
import { BarPointLabel } from "./BarPointLabel";
import { ResultDot } from "./ResultDot";
import { columnHeading, formatAxisTick, shortName, type ChartRow } from "@/lib/analyst-result";
import type { PresentedChartSpec } from "@/lib/api/client";

const config = { series: { label: "Value", color: "var(--chart-2)" } } satisfies ChartConfig;
const margin = { top: 16, right: 20, bottom: 42, left: 8 };

interface Props {
  rows: ChartRow[];
  spec: PresentedChartSpec;
  summary: string;
  toolName: string;
}

export function CartesianResultChart({ rows, spec, summary, toolName }: Props) {
  const x = spec.x ?? "key";
  const y = spec.y ?? "value";
  const tick = (value: unknown) => formatAxisTick(value, spec);
  const xLabel = { value: columnHeading(x), position: "insideBottom" as const, offset: -24 };
  const yLabel = { value: columnHeading(y), angle: -90, position: "insideLeft" as const };

  if (spec.type === "bar") {
    return (
      <ChartContainer config={config} className="h-[22rem] w-full" role="img" aria-label={summary}>
        <BarChart data={rows} layout="vertical" margin={{ ...margin, right: rows.length <= 20 ? 88 : 24 }} accessibilityLayer>
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis type="number" tickFormatter={tick} tickLine={false} axisLine={false} label={{ value: columnHeading(y), position: "insideBottom", offset: -24 }} />
          <YAxis type="category" dataKey={x} width={116} tickFormatter={shortName} tickLine={false} axisLine={false} label={{ value: columnHeading(x), angle: -90, position: "insideLeft" }} />
          <ChartPointTooltip />
          <ReferenceLine x={0} stroke="var(--muted-foreground)" strokeDasharray="4 4" ifOverflow="extendDomain" />
          <Bar dataKey={y} name={columnHeading(y)} fill="var(--color-series)" radius={3} isAnimationActive={false}>
            {rows.length <= 20 ? <LabelList dataKey="__pointLabel" position="right" content={<BarPointLabel />} /> : null}
          </Bar>
        </BarChart>
      </ChartContainer>
    );
  }

  if (spec.type === "scatter") {
    return (
      <ChartContainer config={config} className="h-[22rem] w-full" role="img" aria-label={summary}>
        <ScatterChart margin={margin} accessibilityLayer>
          <CartesianGrid stroke="var(--border)" />
          <XAxis type="number" dataKey={x} name={columnHeading(x)} tickFormatter={tick} tickLine={false} axisLine={false} label={xLabel} />
          <YAxis type="number" dataKey={y} name={columnHeading(y)} width={68} tickFormatter={tick} tickLine={false} axisLine={false} label={yLabel} />
          <Scatter data={rows} fill="var(--color-series)" shape="circle" isAnimationActive={false} />
        </ScatterChart>
      </ChartContainer>
    );
  }

  const outliers = toolName === "outlier_check" && rows.some((row) => row["outlier"] === true);
  return (
    <div>
      <ChartContainer config={config} className="h-[22rem] w-full" role="img" aria-label={summary}>
        <LineChart data={rows} margin={margin} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey={x} minTickGap={36} tickLine={false} axisLine={false} label={xLabel} />
          <YAxis width={68} tickFormatter={tick} tickLine={false} axisLine={false} label={yLabel} />
          <ChartPointTooltip />
          <Line
            type="monotone" dataKey={y} name={columnHeading(y)} stroke="var(--color-series)" strokeWidth={2}
            connectNulls={false} isAnimationActive={false} activeDot={{ r: 4 }}
            dot={(props) => {
              const row = props.payload as ChartRow | undefined;
              return <ResultDot key={`${props.cx}-${props.cy}`} cx={props.cx} cy={props.cy} outlier={row?.["outlier"] === true} showRegular={rows.length <= 40} />;
            }}
          />
        </LineChart>
      </ChartContainer>
      {outliers ? <p className="mt-2 text-xs text-muted-foreground">Outliers are marked with diamonds.</p> : null}
    </div>
  );
}
