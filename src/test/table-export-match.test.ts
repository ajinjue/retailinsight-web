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

/** Screen rows still match the export; metric headings now deliberately differ. */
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

const screenHeadings: Record<string, string[]> = {
  grouped: ["Category", "Sales amount (CAD)", "Rows", "Share"],
  "time series fr-CA": ["Month", "Sales amount (CAD)", "Rows"],
  "unusual months": ["Month", "Sales amount (CAD)", "Rows", "Unusual?"],
  "unusual day asked": ["Day", "Sales amount (CAD)", "Unusual?", "Period"],
};

describe("the on-screen table keeps export rows with display-only metric headings", () => {
  it("has the supplied cases", () => expect(cases.length).toBe(4));
  it.each(cases)("$name", (item) => {
    expect(shownTable(item.result as PresentedResult)).toEqual({ headings: screenHeadings[item.name], rows: item.expected.rows });
  });
});
