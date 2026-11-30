import { pageMeta } from "@/lib/page-meta";
import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => pageMeta("Set a new password", "Set a new password for your RetailInsight AI account."),
  component: () => (
    <AuthCard title="Set a new password">
      <ResetPasswordForm />
    </AuthCard>
  ),
});
