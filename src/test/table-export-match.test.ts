import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { focusTables, outlierTable, outlierView } from "@/lib/analyst-outlier";
import { columnHeading, resultTableHeadings, type PresentedResult } from "@/lib/analyst-result";

interface ExportCase {
  name: string;
  result: unknown;
  expected: { headings: string[]; rows: string[][] };
}

// Supplied by the API; the "csv" entries are the API's own check and are ignored here.
const cases = JSON.parse(readFileSync("src/test/fixtures/table-export-cases.json", "utf8")) as ExportCase[];

/** The table the website shows for a result, as the Export CSV rules describe it. */
function shownTable(result: PresentedResult): { headings: string[]; rows: string[][] } | null {
  const view = outlierView(result);
  const focus = view?.focus ? focusTables(result, view) : null;
  if (focus) {
    return {
      headings: [...focus.asked.headings, "Period"],
      rows: [...focus.asked.rows.map((row) => [...row, "Asked"]), ...(focus.earlier?.rows ?? []).map((row) => [...row, "Earlier"])],
    };
  }
  if (view) {
    const table = outlierTable(result, view);
    return table ? { headings: table.headings, rows: table.rows } : null;
  }
  const table = result.display.table;
  if (!table) return null;
  return { headings: resultTableHeadings(result) ?? table.columns.map(columnHeading), rows: table.rows };
}

describe("the on-screen table matches what the API exports", () => {
  it("has the supplied cases", () => expect(cases.length).toBe(4));
  it.each(cases)("$name", (item) => {
    expect(shownTable(item.result as PresentedResult)).toEqual(item.expected);
  });
});
