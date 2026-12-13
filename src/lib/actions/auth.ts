"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  mapResendConfirmationError,
  mapSignInError,
  mapSignUpError,
} from "@/lib/auth/errors";
import { safeNextPath } from "@/lib/auth/redirect";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  resendConfirmationSchema,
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
      needsEmailConfirmation?: boolean;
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

function unconfiguredEnvResult(): AuthActionResult | null {
  if (getPublicSupabaseEnv().configured) return null;
  return {
    ok: false,
    error:
      "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
  };
}

async function getEmailRedirectTo(): Promise<string | undefined> {
  const origin = await getRequestOrigin();
  return origin ? `${origin}/auth/callback?next=/dashboard` : undefined;
}

export async function signInAction(
  input: SignInInput,
): Promise<AuthActionResult> {
  const envError = unconfiguredEnvResult();
  if (envError) return envError;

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
    if (error.code !== "invalid_credentials") {
      console.error("[auth] signInWithPassword failed:", {
        name: error.name,
        code: error.code,
        status: error.status,
        message: error.message,
      });
    }
    const mapped = mapSignInError(error);
    return {
      ok: false,
      error: mapped.error,
      needsEmailConfirmation: mapped.needsEmailConfirmation,
    };
  }

  redirect(safeNextPath(parsed.data.nextPath));
}

export async function signUpAction(
  input: SignUpInput,
): Promise<AuthActionResult> {
  const envError = unconfiguredEnvResult();
  if (envError) return envError;

  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Please review your registration details.",
    };
  }

  const supabase = await createClient();
  const emailRedirectTo = await getEmailRedirectTo();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: emailRedirectTo ? { emailRedirectTo } : undefined,
  });

  if (error) {
    console.error("[auth] signUp failed:", {
      name: error.name,
      code: error.code,
      status: error.status,
      message: error.message,
    });
    return {
      ok: false,
      error: mapSignUpError(error),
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

export async function resendConfirmationAction(
  email: string,
): Promise<AuthActionResult> {
  const envError = unconfiguredEnvResult();
  if (envError) return envError;

  const parsed = resendConfirmationSchema.safeParse({ email });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }

  const supabase = await createClient();
  const emailRedirectTo = await getEmailRedirectTo();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: emailRedirectTo ? { emailRedirectTo } : undefined,
  });

  if (error) {
    console.error("[auth] resend confirmation failed:", {
      name: error.name,
      code: error.code,
      status: error.status,
      message: error.message,
    });
    return {
      ok: false,
      error: mapResendConfirmationError(error),
    };
  }

  return {
    ok: true,
    requiresEmailConfirmation: true,
    message:
      "Confirmation email resent. Check your inbox (and spam folder), then click the link to verify your account.",
  };
}

export async function signOutAction(): Promise<void> {
  if (getPublicSupabaseEnv().configured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  redirect("/login");
}
