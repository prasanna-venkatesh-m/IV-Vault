"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/redirect";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  signInSchema,
  signUpSchema,
  type SignInInput,
  type SignUpInput,
} from "@/lib/validation/auth";

export type AuthActionResult =
  | {
      ok: true;
      requiresEmailConfirmation?: boolean;
      message?: string;
    }
  | {
      ok: false;
      error: string;
    };

async function getRequestOrigin(): Promise<string> {
  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin) return origin;

  const host =
    headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "";
  if (!host) return "";

  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function signInAction(
  input: SignInInput,
): Promise<AuthActionResult> {
  const env = getPublicSupabaseEnv();
  if (!env.configured) {
    return {
      ok: false,
      error:
        "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Please check your credentials.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      ok: false,
      error: "Invalid email or password.",
    };
  }

  redirect(safeNextPath(parsed.data.nextPath));
}

export async function signUpAction(
  input: SignUpInput,
): Promise<AuthActionResult> {
  const env = getPublicSupabaseEnv();
  if (!env.configured) {
    return {
      ok: false,
      error:
        "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Please review your registration details.",
    };
  }

  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const emailRedirectTo = origin
    ? `${origin}/auth/callback?next=/dashboard`
    : undefined;

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: emailRedirectTo ? { emailRedirectTo } : undefined,
  });

  if (error) {
    if (error.message.toLowerCase().includes("already registered")) {
      return {
        ok: false,
        error: "An account with this email already exists. Try signing in instead.",
      };
    }
    return {
      ok: false,
      error: "Unable to create account right now. Please try again.",
    };
  }

  if (data.session) {
    redirect("/dashboard");
  }

  return {
    ok: true,
    requiresEmailConfirmation: true,
    message:
      "Account created. Check your inbox for a confirmation link before signing in.",
  };
}

export async function signOutAction(): Promise<void> {
  if (getPublicSupabaseEnv().configured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  redirect("/login");
}
