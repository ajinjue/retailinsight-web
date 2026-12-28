import type { MoneyCounts, PreparePreviewResponse, SuggestionsResponse } from "@/lib/api/client";

export const money = (formula: string): MoneyCounts => ({
  formula, formula_display: formula, empty_results: 592, larger_than_base: 0, negative_results: 0,
  opposite_signs: 0, zero_quantity: 0, assumption: "discount_amount is read as a line total: the discount for the whole row, not per unit.",
  notes: ["592 rows have no cost_amount: gross_profit is left empty for them."],
});
const base = { group: "enrich" as const, failed_values: 0, other_currency: 0, rows: 19883, selected: true };
export const moneySuggestions: SuggestionsResponse = {
  dataset_id: "d", version_id: "v1", version_no: 1, steps: [
    { ...base, step: { operation: "add_net_sales", column: "sales_amount", discount_column: "discount_amount", definition: null }, choices: [
      { step: { operation: "add_net_sales", column: "sales_amount", discount_column: "discount_amount", definition: "subtract_discount" }, money: money("net sales = sales_amount − discount_amount") },
      { step: { operation: "add_net_sales", column: "sales_amount", definition: "already_net" }, money: money("net sales = sales_amount") },
    ] },
    { ...base, step: { operation: "add_gross_margin", column: "sales_amount", cost_column: "cost_amount", basis: "net_sales" }, money: null,
      requires: [{ operation: "add_net_sales", column: "sales_amount" }], choices: [
        { step: { operation: "add_gross_margin", column: "sales_amount", cost_column: "cost_amount", basis: "revenue" }, money: money("gross profit = sales_amount − cost_amount") },
      ] },
    { ...base, step: { operation: "add_unit_price", column: "sales_amount", quantity_column: "quantity" }, money: money("unit price = sales_amount ÷ quantity") },
    { ...base, step: { operation: "add_value_bands", column: "sales_amount", limits: null }, bands: {
      bands: [{ band: "Low", label: "Low (up to $51.49)", rows: 19883 }], empty_rows: 0, limits: [51.49, 100], limits_display: ["$51.49", "$100.00"], method: "equal", notes: ["Equal groups from the API."],
    } },
  ],
};
const effect = { cells_changed: 19883, rows_changed: 19883, rows_removed: 0, failed_values: 0, other_currency: 0 };
export const moneyPreview: PreparePreviewResponse = {
  base_version_id: "v1", base_version_no: 1, next_version_no: 2, dataset_id: "d", failed_values: 0, rows_before: 19883, rows_after: 19883,
  warnings_before: 0, warnings_after: 0, type_changes: [], warnings: [], steps: [
    { ...effect, operation: "add_net_sales", columns: ["sales_amount"], money: money("Preview net sales formula"), example_columns: ["net_sales"], examples: [{ row_number: 1, before: [null], after: [100] }] },
    { ...effect, operation: "add_gross_margin", columns: ["sales_amount"], money: money("Preview gross profit formula") },
    { ...effect, operation: "add_unit_price", columns: ["sales_amount"], money: money("Preview unit price formula") },
    { ...effect, operation: "add_value_bands", columns: ["sales_amount"], bands: moneySuggestions.steps[3]!.bands ?? null },
  ],
};