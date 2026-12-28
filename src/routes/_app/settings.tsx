import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { LeaveDemoButton } from "@/components/layout/LeaveDemoButton";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/states/PageHeader";
import { LoadingState } from "@/components/states/LoadingState";
import { useSessionUser } from "@/hooks/use-session-user";
import { useSignOut } from "@/hooks/use-sign-out";
import { BackendConnectionCard } from "@/components/settings/BackendConnectionCard";

export const Route = createFileRoute("/_app/settings")({
  head: () => pageMeta("Settings", "Manage your RetailInsight AI account settings."),
  component: Page,
});

function Page() {
  const user = useSessionUser();
  const signOut = useSignOut();
  return (
    <>
      <PageHeader title="Settings" description="Your account details." />
      {!user ? (
        <LoadingState />
      ) : (
        <div className="max-w-lg rounded-lg border border-border bg-card p-6">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-muted-foreground">{user.is_anonymous ? "Account" : "Email"}</dt><dd className="font-medium break-all">{user.is_anonymous ? "Guest demo" : user.email}</dd></div>
            <div><dt className="text-muted-foreground">Account created</dt><dd className="font-medium">{user.created_at}</dd></div>
          </dl>
          <div className="mt-6">{user.is_anonymous ? <LeaveDemoButton /> : <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>}</div>
        </div>
      )}
      {user ? <BackendConnectionCard userId={user.id} /> : null}
    </>
  );
}
