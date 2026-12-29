import { pageMeta } from "@/lib/page-meta";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { SignInForm } from "@/components/auth/SignInForm";
import { supabase } from "@/lib/supabase";
import { safeSignInRedirect } from "@/lib/sign-in-redirect";

export const Route = createFileRoute("/sign-in")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    return { redirect: safeSignInRedirect(s["redirect"], typeof window === "undefined" ? "https://retailinsight-web.lovable.app" : window.location.origin) };
  },
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session && !data.session.user.is_anonymous) throw redirect({ to: "/dashboard" });
  },
  head: () => pageMeta("Sign in", "Sign in to your RetailInsight AI retail analytics workspace."),
  component: SignInPage,
});

function SignInPage() {
  const search = Route.useSearch();
  return (
    <AuthCard
      title="Sign in"
      description="Welcome back to RetailInsight AI."
      footer={<>No account yet? <Link to="/sign-up" className="text-teal hover:underline">Create one</Link></>}
    >
      <SignInForm redirectTo={search.redirect ?? "/dashboard"} />
    </AuthCard>
  );
}
