import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/auth/session";
import { listRolesWithCounts } from "@/lib/services/roles";
import { RolesManager } from "@/components/roles/roles-manager";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Roles",
};

export default async function RolesPage() {
  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Roles"
          description="Manage target engineering roles mapped to your questions."
        />
        <ErrorState
          title="Supabase is not configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file to manage roles."
        />
      </div>
    );
  }

  const result = await listRolesWithCounts(supabase, userId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles"
        description="Manage target engineering roles mapped to your questions."
      />

      {!result.schemaReady ? (
        <ErrorState
          title={
            /fetch failed|enotfound|econnrefused|etimedout|network/i.test(
              result.schemaError ?? "",
            )
              ? "Unable to reach Supabase"
              : "Database migrations pending"
          }
          description={
            result.schemaError ??
            "Run supabase/migrations/0001 through 0004 in order and refresh."
          }
        />
      ) : (
        <RolesManager roles={result.roles} />
      )}
    </div>
  );
}
