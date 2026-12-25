import { useContext, useState } from "react";
import { Bookmark } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { SavedInsightsContext } from "@/hooks/use-insights";
import { SaveInsightDialog } from "./SaveInsightDialog";
export function SaveInsightButton({ runId, headline }: { runId: string; headline: string }) {
  const saved = useContext(SavedInsightsContext);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const id = savedId ?? saved.get(runId);
  if (id) return <Button variant="outline" size="sm" asChild><Link to="/insights/$insightId" params={{ insightId: id }}><Bookmark aria-hidden />Saved</Link></Button>;
  return <><Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}><Bookmark aria-hidden />Save as insight</Button>
    {open ? <SaveInsightDialog runId={runId} headline={headline} onClose={() => setOpen(false)} onSaved={id => { setSavedId(id); setOpen(false); }} /> : null}</>;
}
