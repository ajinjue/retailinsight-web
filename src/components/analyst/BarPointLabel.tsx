interface Props {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  value?: unknown;
}

export function BarPointLabel({ x, y, width, height, value }: Props) {
  if (typeof value !== "string" || !value) return null;
  const barWidth = width ?? 0;
  const negative = barWidth < 0;
  const labelX = negative ? (x ?? 0) + 6 : (x ?? 0) + barWidth + 6;
  const labelY = (y ?? 0) + (height ?? 0) / 2 + 3;
  return (
    <text x={labelX} y={labelY} fill="var(--foreground)" fontSize={10} textAnchor="start" xmlSpace="preserve">
      {value}
    </text>
  );
}
