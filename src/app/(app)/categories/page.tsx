import type { Metadata } from "next";
import { FolderTreeIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Categories",
};

export default function CategoriesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Manage dynamic technical categories and subcategories."
      />
      <EmptyState
        icon={FolderTreeIcon}
        title="Category & Subcategory CRUD scheduled for Phase 2"
        description="Default categories and subcategories are defined in supabase/migrations/0002_seed_defaults.sql. Interactive management will be implemented in Phase 2."
      />
    </div>
  );
}
