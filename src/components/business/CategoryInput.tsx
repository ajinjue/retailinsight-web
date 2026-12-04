import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { profileSchema } from "@/lib/business-profile";

export function CategoryInput({ values, onChange, draft, onDraftChange }: {
  values: string[]; onChange: (values: string[]) => void; draft: string; onDraftChange: (value: string) => void;
}) {
  const [error, setError] = useState("");
  function add() {
    const items: string[] = [];
    for (const item of draft.split(",")) {
      const parsed = profileSchema.shape.product_categories.element.safeParse(item);
      if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Enter a category name."); return; }
      items.push(parsed.data);
    }
    const next = [...new Set([...values, ...items])];
    if (next.length > 30) { setError("Add at most 30 product categories."); return; }
    onChange(next); onDraftChange(""); setError("");
  }
  return <div className="space-y-2">
    <div className="flex gap-2">
      <Input id="product_categories" value={draft} placeholder="Add a category" onChange={(e) => { onDraftChange(e.target.value); setError(""); }} onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
      }} />
      <Button type="button" variant="outline" size="icon" aria-label="Add category" title="Add category" onClick={add}><Plus className="h-4 w-4" /></Button>
    </div>
    {values.length ? <ul className="flex flex-wrap gap-2">{values.map((value) => <li key={value} className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted px-2 py-1 text-sm">
      <span className="min-w-0 break-words [overflow-wrap:anywhere]">{value}</span><Button type="button" size="icon" variant="ghost" className="h-6 w-6 shrink-0" aria-label={`Remove ${value}`} title={`Remove ${value}`} onClick={() => onChange(values.filter((v) => v !== value))}><X className="h-3 w-3" /></Button>
    </li>)}</ul> : null}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
}
