import { requireAuthenticatedUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = await requireAuthenticatedUser("/dashboard");

  return (
    <AppShell userEmail={user?.email ?? null}>
      {children}
    </AppShell>
  );
}
