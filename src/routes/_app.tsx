import { createFileRoute, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { supabase } from "@/lib/supabase";
import { businessProfileQuery } from "@/hooks/use-business-profile";
import { LoadingState } from "@/components/states/LoadingState";
import { ErrorState } from "@/components/states/ErrorState";

export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user || data.user.is_anonymous) throw redirect({ to: "/sign-in", search: { redirect: location.href } });
    return { profileUserId: data.user.id };
  },
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(businessProfileQuery(context.profileUserId));
  },
  pendingComponent: LoadingState,
  errorComponent: ProfileLoadError,
  component: App,
});

function App() {
  const { profileUserId } = Route.useRouteContext();
  return <AppLayout userId={profileUserId}><Outlet /></AppLayout>;
}

function ProfileLoadError() {
  const router = useRouter();
  return <ErrorState message="We couldn't load your business profile. Please try again." onRetry={() => void router.invalidate()} />;
}
