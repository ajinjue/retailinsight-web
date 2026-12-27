import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ReferenceLine, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { ChartPointTooltip } from "./ChartPointTooltip";
import { KeyboardChartTooltip } from "./KeyboardChartTooltip";
import { BarPointLabel } from "./BarPointLabel";
import { ResultDot } from "./ResultDot";
import { columnHeading, shortName, type ChartRow } from "@/lib/analyst-result";
import { categoryAxisWidth, formatAxisTick, formatDateAxisTick, monthlyDateAxis, numericAxisWidth, shouldCompactAxis } from "@/lib/analyst-chart-format";
import type { PresentedChartSpec } from "@/lib/api/client";

const config = { series: { label: "Value", color: "var(--chart-2)" } } satisfies ChartConfig;
const margin = { top: 16, right: 20, bottom: 8, left: 8 };

interface Props {
  rows: ChartRow[];
  spec: PresentedChartSpec;
  summary: string;
  toolName: string;
  grouping: Record<string, unknown> | null | undefined;
  /** Axis titles to show instead of the names derived from the chart keys. */
  xTitle?: string | null;
  yTitle?: string | null;
}

export function CartesianResultChart({ rows, spec, summary, toolName, grouping, xTitle, yTitle }: Props) {
  const x = spec.x ?? "key";
  const y = spec.y ?? "value";
  const values = rows.map((row) => row[y]);
  const compact = shouldCompactAxis(values, spec);
  const tick = (value: unknown) => formatAxisTick(value, spec, compact);
  const valueWidth = numericAxisWidth(values, spec, compact);
  const valueTitle = yTitle ?? columnHeading(y);
  const longTitle = spec.type !== "scatter" && valueTitle.length > 32;
  const fullTitle = longTitle ? <p className="mb-2 break-words text-xs text-muted-foreground" data-testid="value-axis-title">{valueTitle}</p> : null;
  const xLabel = { value: xTitle ?? columnHeading(x), position: "insideBottom" as const, offset: 10 };
  const yLabel = longTitle ? undefined : { value: valueTitle, angle: -90, position: "insideLeft" as const, offset: 0 };
  const monthly = monthlyDateAxis(rows, x, grouping);
  const dateTick = (value: unknown) => formatDateAxisTick(value, spec, monthly);
  const formatDate = (value: string) => dateTick(value);

  if (spec.type === "bar") {
    // Sort only the finished drawing rows; table pairing and source order stay intact.
    const barRows = [...rows].sort((a, b) => Number(b[y]) - Number(a[y]));
    return (
      <KeyboardChartTooltip rows={barRows} valueTitle={valueTitle}>
        {fullTitle}
        <ChartContainer config={config} className="h-[22rem] w-full" role="img" aria-label={summary} tabIndex={0}>
          <BarChart data={barRows} layout="vertical" margin={{ ...margin, right: rows.length <= 20 ? 88 : 24 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" height={52} tickFormatter={tick} tickLine={false} axisLine={false} {...(longTitle ? {} : { label: { value: valueTitle, position: "insideBottom", offset: 10 } })} />
            <YAxis type="category" dataKey={x} width={categoryAxisWidth(rows, x)} tickFormatter={shortName} tickLine={false} axisLine={false} label={{ value: xTitle ?? columnHeading(x), angle: -90, position: "insideLeft", offset: 0 }} />
            <ChartTooltip content={<ChartPointTooltip valueTitle={valueTitle} />} />
            <ReferenceLine x={0} stroke="var(--muted-foreground)" strokeDasharray="4 4" ifOverflow="extendDomain" />
            <Bar dataKey={y} name={valueTitle} fill="var(--color-series)" radius={3} isAnimationActive={false}>
              {rows.length <= 20 ? <LabelList dataKey="__pointLabel" position="right" content={<BarPointLabel />} /> : null}
            </Bar>
          </BarChart>
        </ChartContainer>
      </KeyboardChartTooltip>
    );
  }

  if (spec.type === "scatter") {
    const compactScatter = compact || shouldCompactAxis(rows.map((row) => row[x]), spec);
    const scatterTick = (value: unknown) => formatAxisTick(value, spec, compactScatter);
    return (
      <ChartContainer config={config} className="h-[22rem] w-full" role="img" aria-label={summary}>
        <ScatterChart margin={margin} accessibilityLayer>
          <CartesianGrid stroke="var(--border)" />
          <XAxis type="number" dataKey={x} name={columnHeading(x)} height={52} tickFormatter={scatterTick} tickLine={false} axisLine={false} label={xLabel} />
          <YAxis type="number" dataKey={y} name={columnHeading(y)} width={valueWidth} tickFormatter={scatterTick} tickLine={false} axisLine={false} {...(yLabel ? { label: yLabel } : {})} />
          <Scatter data={rows} fill="var(--color-series)" shape="circle" isAnimationActive={false} />
        </ScatterChart>
      </ChartContainer>
    );
  }

  const outliers = toolName === "outlier_check" && rows.some((row) => row["outlier"] === true);
  return (
    <div>
      <KeyboardChartTooltip rows={rows} formatLabel={formatDate} valueTitle={valueTitle}>
        {fullTitle}
        <ChartContainer config={config} className="h-[22rem] w-full" role="img" aria-label={summary} tabIndex={0}>
          <LineChart data={rows} margin={margin}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey={x} height={52} minTickGap={36} tickFormatter={dateTick} tickLine={false} axisLine={false} label={xLabel} />
            <YAxis width={valueWidth} tickFormatter={tick} tickLine={false} axisLine={false} {...(yLabel ? { label: yLabel } : {})} />
            <ChartTooltip content={<ChartPointTooltip formatLabel={formatDate} valueTitle={valueTitle} />} />
            <Line
              type="linear" dataKey={y} name={valueTitle} stroke="var(--color-series)" strokeWidth={2}
              connectNulls={false} isAnimationActive={false} activeDot={{ r: 4 }}
              dot={(props) => {
                const row = props.payload as ChartRow | undefined;
                return <ResultDot key={`${props.cx}-${props.cy}`} cx={props.cx} cy={props.cy} outlier={row?.["outlier"] === true} showRegular={rows.length <= 40} />;
              }}
            />
          </LineChart>
        </ChartContainer>
      </KeyboardChartTooltip>
      {outliers ? <p className="mt-2 text-xs text-muted-foreground">Outliers are marked with diamonds.</p> : null}
    </div>
  );
}
