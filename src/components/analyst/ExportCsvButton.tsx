import { apiErrorToast } from "@/lib/api-error-toast";
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";
import { saveBlob } from "@/lib/download";

/** Downloads the CSV the API builds for an answer's table. */
export function ExportCsvButton({ runId, enabled }: { runId: string; enabled: boolean }) {
  const [loading, setLoading] = useState(false);
  if (!enabled) {
    return <Button type="button" variant="outline" size="sm" disabled title="This answer has no table to export"><Download aria-hidden />Export CSV</Button>;
  }
  const download = async () => {
    setLoading(true);
    try {
      const { blob, filename, rowsShown, rowsTotal } = await api.exportCsv(runId);
      saveBlob(blob, filename);
      toast.success(rowsTotal !== null && rowsShown !== null && rowsTotal > rowsShown ? `The CSV has all ${rowsTotal} rows.` : "CSV downloaded.");
    } catch (error) {
      const message = error instanceof ApiError && error.code === "service_unavailable"
        ? error.message
        : friendlyApiError(error).message;
      apiErrorToast(error, message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" disabled={loading} aria-busy={loading} onClick={() => void download()}>
      {loading ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}Export CSV
    </Button>
  );
}
