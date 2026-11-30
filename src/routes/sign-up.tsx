import { pageMeta } from "@/lib/page-meta";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/sign-up")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session && !data.session.user.is_anonymous) throw redirect({ to: "/dashboard" });
  },
  head: () => pageMeta("Create account", "Create your RetailInsight AI account to analyse your retail sales."),
  component: () => (
    <AuthCard
      title="Create your account"
      description="Analyse your sales data with traceable answers."
      footer={<>Already have an account? <Link to="/sign-in" className="text-teal hover:underline">Sign in</Link></>}
    >
      <SignUpForm />
    </AuthCard>
  ),
});
