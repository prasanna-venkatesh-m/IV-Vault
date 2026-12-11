import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getServerSupabaseEnv } from "@/lib/env.server";

/**
 * Creates a server-only Supabase admin client using the service role key.
 * NEVER import this in Client Components or expose it to browsers/MCP callers.
 */
export function createAdminClient() {
  const env = getServerSupabaseEnv();
  if (!env.adminConfigured) {
    throw new Error(
      "Supabase admin credentials (SUPABASE_SERVICE_ROLE_KEY) are not configured.",
    );
  }

  return createClient(env.url, env.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
