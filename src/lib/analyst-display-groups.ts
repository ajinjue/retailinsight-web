import type { QuestionResponse } from "@/lib/api/client";

type Result = NonNullable<QuestionResponse["result"]>;
export interface DisplayGroup {
  source: unknown;
  sourceIndex: number;
  label: string | null;
}

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function textKey(value: unknown, x: string): string | null {
  const row = object(value);
  const key = row ? row[x] ?? row["key"] : value;
  return typeof key === "string" || typeof key === "number" ? String(key) : null;
}

/** An outlier table labels only flagged groups; every other category keeps its raw key. */
function outlierGroups(result: Result, source: unknown[], x: string): DisplayGroup[] {
  const table = result.display.table;
  const keyAt = table?.columns.indexOf(x) ?? -1;
  const flagged = object(result.data)?.["flagged"];
  const labels = new Map<string, string>();
  if (table && keyAt >= 0 && Array.isArray(flagged)) {
    flagged.forEach((item, index) => {
      const key = textKey(item, x);
      const label = table.rows[index]?.[keyAt];
      if (key !== null && typeof label === "string") labels.set(key, label);
    });
  }
  return source.map((value, sourceIndex) => {
    const key = textKey(value, x);
    return { source: value, sourceIndex, label: key === null ? null : labels.get(key) ?? null };
  });
}

/** Pairs raw points, display rows and point labels strictly by their supplied row index. */
export function displayGroups(result: Result, source: unknown[], x: string): DisplayGroup[] | null {
  if (result.tool_name === "outlier_check") return outlierGroups(result, source, x);
  const table = result.display.table;
  if (!table || table.rows.length !== source.length) return null;
  const keyAt = table.columns.indexOf(x);
  if (keyAt < 0) return null;
  const groups: DisplayGroup[] = [];
  for (const [sourceIndex, cells] of table.rows.entries()) {
    const label = cells[keyAt];
    if (label === undefined) return null;
    groups.push({ source: source[sourceIndex], sourceIndex, label });
  }
  return groups;
}
