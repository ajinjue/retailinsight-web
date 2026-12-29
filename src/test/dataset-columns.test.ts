import { describe, expect, it } from "vitest";
import { COLUMN_ROLES, roleFitsType, changedColumns, confirmSuggestions, draftsValid, emptyDraft } from "@/lib/dataset-columns";
import type { DatasetColumn } from "@/lib/api/client";

const col = (o: Partial<DatasetColumn>): DatasetColumn => ({
  column_name: "sales", confirmed_role: null, description: null, inferred_type: "decimal", is_derived: false, needs_confirmation: true,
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
  it("counts selecting the displayed suggestion as an explicit confirmation", () => {
    const c = col({});
    expect(changedColumns([c], { sales: { ...emptyDraft(c), role: "revenue" } }))
      .toEqual([{ column_name: "sales", confirmed_role: "revenue" }]);
  });
  it("bulk confirms every unconfirmed suggestion while preserving saved roles and text edits", () => {
    const a = col({}), b = col({ column_name: "qty", suggested_role: "quantity", needs_confirmation: false });
    const saved = col({ column_name: "price", confirmed_role: "unit_price", suggested_role: "revenue" });
    const drafts = { sales: { ...emptyDraft(a), description: "Sales total", unit: "CAD" }, price: emptyDraft(saved) };
    const next = confirmSuggestions([a, b, saved], drafts);
    expect(next["sales"]).toEqual({ role: "revenue", description: "Sales total", unit: "CAD" });
    expect(next["qty"]?.role).toBe("quantity");
    expect(next["price"]).toEqual(emptyDraft(saved));
    expect(a.confirmed_role).toBeNull();
    expect(drafts.sales.role).toBeNull();
  });
  it("does not bulk-confirm a derived column", () => {
    const derived = col({ is_derived: true, suggested_role: "attribute" });
    expect(confirmSuggestions([derived], { sales: emptyDraft(derived) })["sales"]).toEqual(emptyDraft(derived));
  });
  it("does not invent a role when a suggestion is missing", () => {
    const c = col({ suggested_role: null });
    expect(changedColumns([c], confirmSuggestions([c], { sales: emptyDraft(c) }))).toEqual([]);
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

describe("role/type compatibility", () => {
  const numberRoles = ["revenue", "net_revenue", "quantity", "unit_price", "discount", "cost", "profit", "margin"];
  for (const role of COLUMN_ROLES) {
    for (const type of ["string", "category", "boolean", "integer", "decimal", "date", "datetime"]) {
      it(`${role} fits ${type} only when allowed by the API`, () => {
        const expected = numberRoles.includes(role) ? ["integer", "decimal"].includes(type)
          : role === "date" ? ["date", "datetime"].includes(type) : true;
        expect(roleFitsType(role, type)).toBe(expected);
      });
    }
  }
  it("never submits a stale incompatible role draft", () => {
    expect(changedColumns([col({ inferred_type: "string" })], { sales: { role: "revenue", description: "", unit: "" } })).toEqual([]);
  });
});
