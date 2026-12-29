import type { ColumnRole, ColumnUpdate, DatasetColumn } from "@/lib/api/client";

export const COLUMN_ROLES = [
  "date", "revenue", "net_revenue", "quantity", "unit_price", "discount", "cost", "profit",
  "margin", "product", "category", "channel", "location", "attribute", "identifier", "other",
] as const satisfies readonly ColumnRole[];

/** Match the API's role/type requirements without inspecting or converting values. */
export function roleFitsType(role: ColumnRole, inferredType: string): boolean {
  if (["revenue", "net_revenue", "quantity", "unit_price", "discount", "cost", "profit", "margin"].includes(role)) {
    return inferredType === "integer" || inferredType === "decimal";
  }
  if (role === "date") return inferredType === "date" || inferredType === "datetime";
  return true;
}

export const needsColumnCleaning = (c: DatasetColumn) =>
  !c.is_derived && !c.confirmed_role && !!c.suggested_role && !roleFitsType(c.suggested_role, c.inferred_type);

export const DESCRIPTION_MAX = 500;
export const UNIT_MAX = 40;

/** What the user has typed or picked for one column. `role` is null until they pick one. */
export interface ColumnDraft {
  role: ColumnRole | null;
  description: string;
  unit: string;
}

export const emptyDraft = (c: DatasetColumn): ColumnDraft => ({ role: null, description: c.description ?? "", unit: c.unit ?? "" });

/** Confirm available suggestions without changing saved roles or text edits. */
export function confirmSuggestions(columns: DatasetColumn[], drafts: Record<string, ColumnDraft>) {
  const next = { ...drafts };
  for (const c of columns) {
    if (!c.is_derived && !c.confirmed_role && c.suggested_role && roleFitsType(c.suggested_role, c.inferred_type)) {
      next[c.column_name] = { ...(next[c.column_name] ?? emptyDraft(c)), role: c.suggested_role };
    }
  }
  return next;
}

const norm = (v: string) => (v.trim() === "" ? null : v.trim());

/** Only changed columns, each with only its changed fields. */
export function changedColumns(saved: DatasetColumn[], drafts: Record<string, ColumnDraft>): ColumnUpdate[] {
  const out: ColumnUpdate[] = [];
  for (const c of saved) {
    const d = drafts[c.column_name];
    if (!d) continue;
    const u: ColumnUpdate = { column_name: c.column_name };
    if (d.role !== null && d.role !== c.confirmed_role && roleFitsType(d.role, c.inferred_type)) u.confirmed_role = d.role;
    if (norm(d.description) !== (c.description ?? null)) u.description = norm(d.description);
    if (norm(d.unit) !== (c.unit ?? null)) u.unit = norm(d.unit);
    if (Object.keys(u).length > 1) out.push(u);
  }
  return out;
}

export const draftsValid = (drafts: Record<string, ColumnDraft>) =>
  Object.values(drafts).every((d) => d.description.trim().length <= DESCRIPTION_MAX && d.unit.trim().length <= UNIT_MAX);
