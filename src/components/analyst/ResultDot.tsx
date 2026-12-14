interface Props {
  cx: number | undefined;
  cy: number | undefined;
  outlier?: boolean;
  showRegular: boolean;
}

export function ResultDot({ cx, cy, outlier = false, showRegular }: Props) {
  if (typeof cx !== "number" || typeof cy !== "number") return null;
  if (outlier) {
    return (
      <g role="img" aria-label="Outlier">
        <path d={`M ${cx} ${cy - 6} L ${cx + 6} ${cy} L ${cx} ${cy + 6} L ${cx - 6} ${cy} Z`} fill="var(--destructive)" stroke="var(--background)" strokeWidth={2} />
      </g>
    );
  }
  return showRegular ? <circle cx={cx} cy={cy} r={3} fill="var(--color-series)" stroke="var(--background)" strokeWidth={1.5} /> : null;
}
