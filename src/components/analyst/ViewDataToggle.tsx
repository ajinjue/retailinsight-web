import { useState } from "react";
import { ChevronDown, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResultTable } from "./ResultTable";
import type { ResultDisplay } from "@/lib/api/client";

interface Props {
  table: NonNullable<ResultDisplay["table"]>;
  total?: number | null;
}

export function ViewDataToggle({ table, total }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button type="button" variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Table2 aria-hidden />View data<ChevronDown className={open ? "rotate-180" : ""} aria-hidden />
      </Button>
      {open ? <div className="mt-3"><ResultTable table={table} total={total ?? null} /></div> : null}
    </div>
  );
}
