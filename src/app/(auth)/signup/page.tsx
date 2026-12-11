import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create Account",
};

export default async function SignUpPage() {
  const auth = await getAuthContext();

  if (auth.configured && auth.user) {
    redirect("/dashboard");
  }

  return <AuthForm mode="signup" supabaseConfigured={auth.configured} />;
}
