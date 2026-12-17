interface Props {
  cx: number | undefined;
  cy: number | undefined;
  outlier?: boolean;
  unusual?: "high" | "low" | "yes" | undefined;
  /** Earlier comparison points: a hollow grey circle, so colour is not the only cue. */
  muted?: boolean;
  showRegular: boolean;
}

export function ResultDot({ cx, cy, outlier = false, unusual, muted = false, showRegular }: Props) {
  if (typeof cx !== "number" || typeof cy !== "number") return null;
  if (outlier || unusual) {
    const label = unusual === "high" ? "Unusually high value" : unusual === "low" ? "Unusually low value" : "Outlier";
    return (
      <g role="img" aria-label={label}>
        <path d={`M ${cx} ${cy - 6} L ${cx + 6} ${cy} L ${cx} ${cy + 6} L ${cx - 6} ${cy} Z`} fill="var(--destructive)" stroke="var(--background)" strokeWidth={2} />
      </g>
    );
  }
  if (!showRegular) return null;
  return muted
    ? <circle cx={cx} cy={cy} r={3} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={1.5} />
    : <circle cx={cx} cy={cy} r={3} fill="var(--color-series)" stroke="var(--background)" strokeWidth={1.5} />;
}
