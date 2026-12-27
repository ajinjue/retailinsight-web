import { Link } from "@tanstack/react-router";
import type { StoryInsight } from "@/hooks/use-data-story";
import { savedDate } from "@/lib/insights";

interface Props {
  item: StoryInsight; locale: string;
  versions: { id: string; version_no: number }[] | undefined;
  currentVersionId: string | null | undefined;
  versionsFailed: boolean;
}
export function OtherStoryCard({ item, locale, versions, currentVersionId, versionsFailed }: Props) {
  const version = versions?.find(value => value.id === item.version_id);
  const versionText = versionsFailed ? "Version could not be checked" : !versions ? "Loading version…"
    : version ? `Version ${version.version_no}` : "Version no longer available";
  return <article className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-4">
    <h4 className="break-words font-semibold text-foreground"><Link to="/insights/$insightId" params={{ insightId: item.id }} className="hover:text-teal hover:underline">{item.title}</Link></h4>
    {item.headline ? <p className="whitespace-pre-wrap break-words text-sm text-foreground">{item.headline}</p> : null}
    {item.note ? <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.note}</p> : null}
    <div className="space-y-1 text-xs text-muted-foreground">
      <p>{versionText} · Saved on {savedDate(item.created_at, locale)}</p>
      {version && currentVersionId && version.id !== currentVersionId ? <p>From an older version</p> : null}
    </div>
  </article>;
}
