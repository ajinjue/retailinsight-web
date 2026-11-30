import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { EmptyState } from "@/components/states/EmptyState";
import { PageHeader } from "@/components/states/PageHeader";

export const Route = createFileRoute("/_app/analyst/$conversationId")({
  head: () => pageMeta("Conversation", "Review your retail sales analysis conversation."),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Conversation" />
      <EmptyState icon={MessageSquare} title="Conversations are coming soon" message="Saved conversations will open here." />
    </>
  );
}
