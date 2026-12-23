import type { QuestionResponse } from "@/lib/api/client";

type Result = NonNullable<QuestionResponse["result"]>;
export interface DisplayGroup {
  source: unknown;
  sourceIndex: number;
  label: string;
}

/**
 * Pairs raw chart points with the API's display-table category cells.
 * A rank cell identifies the raw point; otherwise both lists use their supplied order.
 */
export function displayGroups(result: Result, source: unknown[], x: string): DisplayGroup[] | null {
  const table = result.display.table;
  if (!table || table.rows.length !== source.length) return null;
  const keyAt = table.columns.indexOf(x);
  if (keyAt < 0) return null;
  const rankAt = table.columns.indexOf("rank");
  const used = new Set<number>();
  const groups: DisplayGroup[] = [];
  for (const [tableIndex, cells] of table.rows.entries()) {
    const label = cells[keyAt];
    if (label === undefined) return null;
    let sourceIndex = tableIndex;
    if (rankAt >= 0) {
      const rank = cells[rankAt] ?? "";
      if (!/^\d+$/.test(rank)) return null;
      sourceIndex = Number(rank) - 1;
    }
    if (sourceIndex < 0 || sourceIndex >= source.length || used.has(sourceIndex)) return null;
    used.add(sourceIndex);
    groups.push({ source: source[sourceIndex], sourceIndex, label });
  }
  return groups;
}
