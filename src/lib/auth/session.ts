import "server-only";

import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type AuthContext =
  | { configured: false; user: null }
  | { configured: true; user: User | null };

export async function getAuthContext(): Promise<AuthContext> {
  await connection();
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
  user: User;
  supabase: Awaited<ReturnType<typeof createClient>>;
}> {
  await connection();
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
