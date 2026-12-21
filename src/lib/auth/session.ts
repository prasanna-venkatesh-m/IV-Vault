import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Temporarily disabled while building core features; set to true to re-enable auth.
export const AUTH_ENABLED = false;
export const DEV_WORKSPACE_USER_ID = "00000000-0000-0000-0000-000000000001";

export type WorkspaceContext = {
  userId: string;
  supabase: SupabaseClient | null;
  configured: boolean;
};

export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  await connection();
  const env = getPublicSupabaseEnv();
  if (!env.configured) {
    return { userId: DEV_WORKSPACE_USER_ID, supabase: null, configured: false };
  }

  if (!AUTH_ENABLED) {
    const supabase = await createClient();
    return { userId: DEV_WORKSPACE_USER_ID, supabase, configured: true };
  }

  const { user, supabase } = await requireAuthenticatedUser("/dashboard");
  return {
    userId: user?.id ?? DEV_WORKSPACE_USER_ID,
    supabase,
    configured: true,
  };
}

export type AuthContext =
  | { configured: false; user: null }
  | { configured: true; user: User | null };

export async function getAuthContext(): Promise<AuthContext> {
  await connection();
  if (!AUTH_ENABLED) {
    return { configured: false, user: null };
  }

  const env = getPublicSupabaseEnv();
  if (!env.configured) {
    return { configured: false, user: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { configured: true, user };
}

export async function requireAuthenticatedUser(nextPath = "/dashboard"): Promise<{
  user: User | null;
  supabase: SupabaseClient | null;
}> {
  await connection();
  if (!AUTH_ENABLED) {
    return { user: null, supabase: null };
  }

  const env = getPublicSupabaseEnv();
  if (!env.configured) {
    redirect("/login?setup=1");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  return { user, supabase };
}
