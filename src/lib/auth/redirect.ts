const FALLBACK_PATH = "/dashboard";

export function safeNextPath(
  value: string | null | undefined,
  fallback = FALLBACK_PATH,
): string {
  if (!value) return fallback;

  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    return fallback;
  }
  if (path.includes("://") || path.includes("\0")) {
    return fallback;
  }

  return path;
}
