import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/auth/session";
import { listCategoriesWithDetails } from "@/lib/services/categories";
import { CategoriesManager } from "@/components/categories/categories-manager";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Categories",
};

export default async function CategoriesPage() {
  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Categories"
          description="Manage dynamic technical categories and subcategories."
        />
        <ErrorState
          title="Supabase is not configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file to manage categories."
        />
      </div>
    );
  }

  const result = await listCategoriesWithDetails(supabase, userId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Manage dynamic technical categories and subcategories."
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
        <CategoriesManager categories={result.categories} />
      )}
    </div>
  );
}
