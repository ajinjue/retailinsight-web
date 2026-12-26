import { useEffect, useRef } from "react";
import type { ResultDisplay } from "@/lib/api/client";

/** Dashboard-only presentation; Analyst and Insight keep their original KPI cards. */
export function StoryKpi({ kpi }: { kpi: NonNullable<ResultDisplay["kpi"]> }) {
  const container = useRef<HTMLParagraphElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const box = container.current;
    const text = value.current;
    if (!box || !text) return;
    const fit = () => {
      text.style.fontSize = "30px";
      const width = text.getBoundingClientRect().width;
      if (width && box.clientWidth) text.style.fontSize = `${Math.min(30, 30 * box.clientWidth / width)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    let mounted = true;
    void document.fonts?.ready.then(() => { if (mounted) fit(); });
    return () => { mounted = false; observer.disconnect(); };
  }, [kpi.value]);
  return <div className="min-w-0 space-y-2">
    <p ref={container} className="min-w-0 font-semibold tracking-tight text-foreground">
      <span ref={value} className="inline-block whitespace-nowrap text-3xl">{kpi.value}</span>
    </p>
    {kpi.change || kpi.pct_change || kpi.percent ? <div className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-foreground">
      {kpi.change ? <span>Change: {kpi.change}</span> : null}
      {kpi.pct_change ? <span>Percentage change: {kpi.pct_change}</span> : null}
      {kpi.percent ? <span>Percent: {kpi.percent}</span> : null}
    </div> : null}
    {kpi.base_period ? <p className="break-words text-xs text-muted-foreground">Compared with {kpi.base_period}</p> : null}
  </div>;
}