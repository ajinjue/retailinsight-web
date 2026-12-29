import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ColumnProfile, ColumnRole, DatasetColumn } from "@/lib/api/client";
import { needsColumnCleaning, roleFitsType, COLUMN_ROLES, DESCRIPTION_MAX, UNIT_MAX, type ColumnDraft } from "@/lib/dataset-columns";

interface Props {
  column: DatasetColumn;
  stats: ColumnProfile | undefined;
  draft: ColumnDraft;
  readOnly: boolean;
  onChange: (d: ColumnDraft) => void;
}

export function ColumnCard({ column: c, stats, draft, readOnly, onChange }: Props) {
  const needsCleaning = needsColumnCleaning(c);
  const attention = needsCleaning || (c.needs_confirmation && !c.confirmed_role);
  const role = c.is_derived ? c.confirmed_role ?? "" : draft.role ?? c.confirmed_role ?? c.suggested_role ?? "";
  const formula = typeof c.derivation?.["formula"] === "string" ? c.derivation["formula"] : null;
  const unsaved = draft.role !== null && draft.role !== c.confirmed_role;
  const id = `col-${c.position}`;
  const descTooLong = draft.description.trim().length > DESCRIPTION_MAX;
  const unitTooLong = draft.unit.trim().length > UNIT_MAX;
  return (
    <li className={`rounded-lg border p-4 ${attention ? "border-amber-400 bg-amber-50" : "border-border bg-card"}`}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold text-foreground">{c.column_name}</span>
        {c.source_name && c.source_name !== c.column_name ? <span className="text-xs text-muted-foreground">{c.source_name}</span> : null}
        <span className="text-xs text-muted-foreground">· {c.inferred_type}</span>
        {c.is_derived ? <Badge variant="secondary" className="px-2 py-0 text-[11px] font-medium" aria-label={`${c.column_name}: Added by Enrich`}>Added by Enrich</Badge> : null}
        {unsaved ? <span className="text-xs font-medium text-muted-foreground">Unsaved</span> : attention ? <span className="text-xs font-medium text-amber-700">{needsCleaning ? "Needs cleaning" : "Needs confirmation"}</span> : null}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Suggested: {c.suggested_role ?? "—"}{c.role_confidence != null ? ` (${Math.round(c.role_confidence * 100)}%)` : ""}
        {stats ? ` · Missing ${stats.null_pct}% · ${stats.distinct_count} distinct` : ""}
      </p>
      {stats && stats.sample_values.length > 0 ? (
        <p className="mt-1 truncate text-xs text-muted-foreground">Samples: {stats.sample_values.slice(0, 5).map((v) => (v === null ? "(empty)" : String(v))).join(", ")}</p>
      ) : null}
      {needsCleaning ? <p id={`${id}-cleaning`} className="mt-2 text-xs text-muted-foreground">
        {c.suggested_role === "date" ? "These dates are stored as text. Clean this column first, then confirm its role." : "These numbers are stored as text. Clean this column first, then confirm its role."}
      </p> : null}
      {formula ? <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium text-teal">How this column is added</summary>
        <p className="mt-1 whitespace-pre-wrap break-words">{formula}</p>
      </details> : null}
      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(220px,auto)_minmax(0,1fr)_120px]">
        <div className="space-y-1">
          <Label htmlFor={`${id}-role`}>Role</Label>
          <div className="flex items-center gap-2">
          <Select value={c.is_derived ? c.confirmed_role ?? "" : draft.role ?? c.confirmed_role ?? ""} disabled={readOnly || c.is_derived} onValueChange={(v) => onChange({ ...draft, role: v as ColumnRole })}>
            <SelectTrigger id={`${id}-role`} aria-describedby={needsCleaning ? `${id}-cleaning` : undefined}><SelectValue placeholder={c.suggested_role ?? "Choose a role"} /></SelectTrigger>
            <SelectContent>{COLUMN_ROLES.map((r) => <SelectItem key={r} value={r} disabled={!roleFitsType(r, c.inferred_type)}>{r}</SelectItem>)}</SelectContent>
          </Select>
          {!readOnly && !c.is_derived && !c.confirmed_role ? <Button variant="outline" size="sm" disabled={!role || !roleFitsType(role as ColumnRole, c.inferred_type)}
            onClick={() => { if (role) onChange({ ...draft, role: role as ColumnRole }); }}>Confirm</Button> : null}
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-desc`}>Description</Label>
          <Input id={`${id}-desc`} value={draft.description} readOnly={readOnly} aria-invalid={descTooLong}
            onChange={(e) => onChange({ ...draft, description: e.target.value })} />
          {descTooLong ? <p className="text-xs text-destructive">Up to {DESCRIPTION_MAX} characters.</p> : null}
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-unit`}>Unit</Label>
          <Input id={`${id}-unit`} value={draft.unit} readOnly={readOnly} aria-invalid={unitTooLong}
            onChange={(e) => onChange({ ...draft, unit: e.target.value })} />
          {unitTooLong ? <p className="text-xs text-destructive">Up to {UNIT_MAX} characters.</p> : null}
        </div>
      </div>
    </li>
  );
}
