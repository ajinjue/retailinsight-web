import { describe, expect, it } from "vitest";
import { changedColumns, draftsValid, emptyDraft } from "@/lib/dataset-columns";
import type { DatasetColumn } from "@/lib/api/client";

const col = (o: Partial<DatasetColumn>): DatasetColumn => ({
  column_name: "sales", confirmed_role: null, description: null, inferred_type: "decimal", needs_confirmation: true,
  position: 0, role_confidence: 0.8, source_name: null, suggested_role: "revenue", unit: null, ...o,
});

describe("changedColumns", () => {
  it("sends nothing when nothing changed", () => {
    const c = col({});
    expect(changedColumns([c], { sales: emptyDraft(c) })).toEqual([]);
  });
  it("sends only changed fields of changed columns", () => {
    const a = col({}), b = col({ column_name: "qty", unit: "pcs" });
    const out = changedColumns([a, b], { sales: { role: "revenue", description: "", unit: "" }, qty: emptyDraft(b) });
    expect(out).toEqual([{ column_name: "sales", confirmed_role: "revenue" }]);
  });
  it("clears a field to null and trims text", () => {
    const c = col({ description: "old" });
    expect(changedColumns([c], { sales: { role: null, description: "  ", unit: " CAD " } }))
      .toEqual([{ column_name: "sales", description: null, unit: "CAD" }]);
  });
  it("enforces 500 / 40 character limits", () => {
    expect(draftsValid({ a: { role: null, description: "x".repeat(500), unit: "y".repeat(40) } })).toBe(true);
    expect(draftsValid({ a: { role: null, description: "x".repeat(501), unit: "" } })).toBe(false);
    expect(draftsValid({ a: { role: null, description: "", unit: "y".repeat(41) } })).toBe(false);
  });
});
