import type { Metadata } from "next";
import { BriefcaseIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Roles",
};

export default function RolesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles"
        description="Manage target engineering roles mapped to your questions."
      />
      <EmptyState
        icon={BriefcaseIcon}
        title="Role Management scheduled for Phase 2"
        description="Initial engineering roles are seeded per user in supabase/migrations/0002_seed_defaults.sql. Create, edit, and delete controls will be built in Phase 2."
      />
    </div>
  );
}
