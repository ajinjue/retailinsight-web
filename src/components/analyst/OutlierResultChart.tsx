import { CartesianGrid, Line, LineChart, ReferenceArea, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { OutlierLegend } from "./OutlierLegend";
import { OutlierTooltip } from "./OutlierTooltip";
import { ResultDot } from "./ResultDot";
import { columnHeading, type ChartRow } from "@/lib/analyst-result";
import { formatAxisTick, formatDateAxisTick, monthlyDateAxis, numericAxisWidth, shouldCompactAxis } from "@/lib/analyst-chart-format";
import type { OutlierView } from "@/lib/analyst-outlier";
import type { PresentedChartSpec } from "@/lib/api/client";

const config = { series: { label: "Value", color: "var(--chart-2)" } } satisfies ChartConfig;
const margin = { top: 16, right: 20, bottom: 8, left: 8 };
const BAND_PAD = 8;

interface BandProps { x?: number; y?: number; width?: number; height?: number }

/** Padded so that a single asked day still shows as a visible band. */
function FocusBand({ x = 0, y = 0, width = 0, height = 0 }: BandProps) {
  return <rect data-testid="asked-period-band" x={x - BAND_PAD} y={y} width={width + BAND_PAD * 2} height={height} fill="var(--color-series)" fillOpacity={0.12} />;
}

interface Props {
  rows: ChartRow[];
  spec: PresentedChartSpec;
  summary: string;
  view: OutlierView;
  grouping: Record<string, unknown> | null | undefined;
}

export function OutlierResultChart({ rows, spec, summary, view, grouping }: Props) {
  const x = spec.x ?? "key";
  const y = spec.y ?? "value";
  const values = rows.map((row) => row[y]);
  const compact = shouldCompactAxis(values, spec);
  const monthly = view.grain ? view.monthlyTicks : monthlyDateAxis(rows, x, grouping);
  const dateTick = (value: unknown) => formatDateAxisTick(value, spec, monthly);
  const focused = !!view.focus;
  const asked = rows.filter((row) => row.__asked);
  const first = asked[0]?.[x];
  const last = asked[asked.length - 1]?.[x];
  const yName = view.yLabel ?? columnHeading(y);
  const longTitle = yName.length > 32;
  const line = { type: "linear" as const, strokeWidth: 2, connectNulls: false, isAnimationActive: false };
  return (
    <div>
      {longTitle ? <p className="mb-2 break-words text-xs text-muted-foreground" data-testid="value-axis-title">{yName}</p> : null}
      <ChartContainer config={config} className="h-[22rem] w-full" role="img" aria-label={summary}>
        <LineChart data={rows} margin={margin} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey={x} height={52} minTickGap={36} tickFormatter={dateTick} tickLine={false} axisLine={false} label={{ value: view.xLabel ?? columnHeading(x), position: "insideBottom", offset: 10 }} />
          <YAxis width={numericAxisWidth(values, spec, compact)} tickFormatter={(value: unknown) => formatAxisTick(value, spec, compact)} tickLine={false} axisLine={false} {...(longTitle ? {} : { label: { value: yName, angle: -90, position: "insideLeft", offset: 0 } })} />
          {typeof first === "string" && typeof last === "string" ? <ReferenceArea x1={first} x2={last} ifOverflow="visible" shape={<FocusBand />} /> : null}
          <ChartTooltip content={<OutlierTooltip formatDate={dateTick} valueTitle={yName} />} />
          {focused ? <Line {...line} dataKey={y} stroke="var(--muted-foreground)" strokeOpacity={0.55} dot={false} activeDot={false} tooltipType="none" /> : null}
          {focused ? <Line {...line} dataKey="__askedValue" stroke="var(--color-series)" dot={false} activeDot={false} tooltipType="none" /> : null}
          <Line
            {...line} dataKey={y} name={yName} stroke={focused ? "transparent" : "var(--color-series)"} activeDot={{ r: 4 }}
            dot={(props) => {
              const row = props.payload as ChartRow | undefined;
              const earlier = focused && !row?.__asked;
              return <ResultDot key={`${props.cx}-${props.cy}`} cx={props.cx} cy={props.cy} unusual={row?.__unusual} muted={earlier} showRegular={rows.length <= 40 || (focused && !earlier)} />;
            }}
          />
        </LineChart>
      </ChartContainer>
      <OutlierLegend view={view} hasUnusual={rows.some((row) => row.__unusual)} />
    </div>
  );
}
