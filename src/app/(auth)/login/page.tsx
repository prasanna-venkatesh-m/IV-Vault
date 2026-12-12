import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/redirect";
import { AUTH_ENABLED, getAuthContext } from "@/lib/auth/session";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  if (!AUTH_ENABLED) {
    redirect(safeNextPath(params.next));
  }

  const auth = await getAuthContext();

  if (auth.configured && auth.user) {
    redirect(safeNextPath(params.next));
  }

  const initialError =
    params.error === "auth_callback_failed"
      ? "Email confirmation link was invalid or expired. Please sign in or request a new link."
      : undefined;

  return (
    <AuthForm
      mode="login"
      nextPath={safeNextPath(params.next)}
      initialError={initialError}
      supabaseConfigured={auth.configured}
    />
  );
}
