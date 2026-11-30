import { pageMeta } from "@/lib/page-meta";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const Route = createFileRoute("/forgot-password")({
  ssr: false,
  head: () => pageMeta("Forgot password", "Request a password reset for your RetailInsight AI account."),
  component: () => (
    <AuthCard
      title="Reset your password"
      description="Enter your email and we will send you a reset link."
      footer={<Link to="/sign-in" className="text-teal hover:underline">Back to sign in</Link>}
    >
      <ForgotPasswordForm />
    </AuthCard>
  ),
});
