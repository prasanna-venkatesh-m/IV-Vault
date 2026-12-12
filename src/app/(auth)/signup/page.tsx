import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AUTH_ENABLED, getAuthContext } from "@/lib/auth/session";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create Account",
};

export default async function SignUpPage() {
  if (!AUTH_ENABLED) {
    redirect("/dashboard");
  }

  const auth = await getAuthContext();

  if (auth.configured && auth.user) {
    redirect("/dashboard");
  }

  return <AuthForm mode="signup" supabaseConfigured={auth.configured} />;
}
