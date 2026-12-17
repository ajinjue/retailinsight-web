import { ResultTable } from "./ResultTable";
import type { HeadedTable } from "@/lib/analyst-outlier";

interface Props {
  asked: HeadedTable;
  earlier: HeadedTable | null;
  unitPlural: string;
}

export function OutlierDataTables({ asked, earlier, unitPlural }: Props) {
  return (
    <div className="space-y-4">
      <ResultTable table={asked} headings={asked.headings} />
      {earlier ? <div>
        <h4 className="mb-2 text-sm font-medium text-foreground">Unusual earlier {unitPlural}</h4>
        <ResultTable table={earlier} headings={earlier.headings} />
      </div> : null}
    </div>
  );
}
