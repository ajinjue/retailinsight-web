import { createFileRoute, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { supabase } from "@/lib/supabase";
import { clearEndedGuest, isMissingSession, DEMO_UNAVAILABLE_MESSAGE, guestMarker, rememberGuest, forgetGuest } from "@/lib/guest-session";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";

export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: async ({ location, context }) => {
    const stored = await supabase.auth.getSession();
    const { data, error } = await supabase.auth.getUser();
    if (error && isMissingSession(error) && (stored.data.session?.user.is_anonymous || guestMarker())) {
      await clearEndedGuest(context.queryClient);
      throw redirect({ to: "/", search: { demoEnded: true } });
    }
    if (error && !isMissingSession(error)) throw new Error("We couldn't check your session. Please try again.");
    if (!data.user) {
      if (guestMarker()) { await clearEndedGuest(context.queryClient); throw redirect({ to: "/", search: { demoEnded: true } }); }
      throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    }
    if (data.user.is_anonymous) rememberGuest(); else forgetGuest();
    return { profileUserId: data.user.id, isGuest: !!data.user.is_anonymous };
  },
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(businessProfileQuery(context.profileUserId, context.isGuest));
  },
  pendingComponent: LoadingState,
  errorComponent: ProfileLoadError,
  component: App,
});

function App() {
  const { profileUserId, isGuest } = Route.useRouteContext();
  return <AppLayout key={profileUserId} userId={profileUserId} isGuest={isGuest}><Outlet /></AppLayout>;
}

function ProfileLoadError({ error }: { error: unknown }) {
  const router = useRouter();
  return <ErrorState message={error instanceof Error ? error.message : DEMO_UNAVAILABLE_MESSAGE} retryLabel="Retry" onRetry={() => void router.invalidate()} />;
}
