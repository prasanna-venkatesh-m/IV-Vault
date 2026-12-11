export type PublicSupabaseEnv = {
  url: string;
  anonKey: string;
  configured: boolean;
};

export function getPublicSupabaseEnv(): PublicSupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const configured =
    url.length > 0 &&
    anonKey.length > 0 &&
    !url.includes("your-project-ref") &&
    !anonKey.includes("your-anon");

  return { url, anonKey, configured };
}