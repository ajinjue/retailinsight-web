import { useState, type ReactNode } from "react";
import { ChevronDown, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResultTable } from "./ResultTable";
import type { ResultDisplay } from "@/lib/api/client";

interface Props {
  table?: NonNullable<ResultDisplay["table"]> | null;
  total?: number | null;
  headings?: string[] | undefined;
  locale?: string | undefined;
  /** Shown instead of the table when supplied. */
  children?: ReactNode;
}

export function ViewDataToggle({ table, total, headings, locale, children }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button type="button" variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Table2 aria-hidden />View data<ChevronDown className={open ? "rotate-180" : ""} aria-hidden />
      </Button>
      {open ? <div className="mt-3">{children ?? (table ? <ResultTable table={table} total={total ?? null} headings={headings} locale={locale} /> : null)}</div> : null}
    </div>
  );
}
