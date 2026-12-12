import type { Metadata } from "next";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getMcpServerEnv, getServerSupabaseEnv } from "@/lib/env.server";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const { user } = await requireAuthenticatedUser("/settings");
  const supabaseEnv = getServerSupabaseEnv();
  const mcpEnv = getMcpServerEnv();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Account details, appearance preferences, and server configuration status."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <CardDescription>
              {user
                ? "Authenticated via Supabase Auth. All vault records are isolated to your user ID using PostgreSQL Row Level Security."
                : "Authentication is currently hidden while building core features."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {user ? (
              <>
                <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-medium text-foreground">{user.email}</span>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2">
                  <span className="text-muted-foreground">User ID</span>
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                    {user.id}
                  </code>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2">
                <span className="text-muted-foreground">Auth Mode</span>
                <Badge variant="outline">Temporarily hidden</Badge>
              </div>
            )}
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Appearance</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Light / Dark / System
                </span>
                <ThemeToggle />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Server &amp; Integration Status</CardTitle>
            <CardDescription>
              Presence check for server environment variables. Secret values are
              never exposed to client components.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Supabase Public Env</span>
              <Badge variant={supabaseEnv.configured ? "default" : "outline"}>
                {supabaseEnv.configured ? "Configured" : "Not configured"}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-2">
              <span className="text-muted-foreground">
                Supabase Service Role (Server-only)
              </span>
              <Badge
                variant={supabaseEnv.adminConfigured ? "default" : "outline"}
              >
                {supabaseEnv.adminConfigured ? "Configured" : "Not configured"}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">MCP Auth Secret</span>
              <Badge variant={mcpEnv.configured ? "default" : "outline"}>
                {mcpEnv.configured ? "Configured" : "Pending Phase 5"}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
