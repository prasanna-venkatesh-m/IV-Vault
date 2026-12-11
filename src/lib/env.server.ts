import "server-only";

export type ServerSupabaseEnv = {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  configured: boolean;
  adminConfigured: boolean;
};

export function getServerSupabaseEnv(): ServerSupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  const configured =
    url.length > 0 &&
    anonKey.length > 0 &&
    !url.includes("your-project-ref") &&
    !anonKey.includes("your-anon");

  const adminConfigured =
    configured &&
    serviceRoleKey.length > 0 &&
    !serviceRoleKey.includes("your-service-role");

  return {
    url,
    anonKey,
    serviceRoleKey,
    configured,
    adminConfigured,
  };
}

export function getMcpServerEnv(): {
  authSecret: string;
  ownerUserId: string;
  configured: boolean;
} {
  const authSecret = process.env.MCP_AUTH_SECRET?.trim() ?? "";
  const ownerUserId = process.env.MCP_OWNER_USER_ID?.trim() ?? "";

  const configured =
    authSecret.length >= 16 && !authSecret.includes("generate-a-long-random");

  return {
    authSecret,
    ownerUserId,
    configured,
  };
}
