import type { Metadata } from "next";
import { FlameIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Priority Questions",
};

export default function PriorityPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Priority Questions"
        description="Focus on critical and high-priority interview questions."
      />
      <EmptyState
        icon={FlameIcon}
        title="Priority filtering scheduled for Phases 2 & 3"
        description="Questions prioritized as Critical and High will be surfaced here with database-level sorting and filtering."
      />
    </div>
  );
}
