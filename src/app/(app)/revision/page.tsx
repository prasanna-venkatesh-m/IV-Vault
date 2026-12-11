import type { Metadata } from "next";
import { RepeatIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Revision Center",
};

export default function RevisionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Revision Center"
        description="Track spaced repetition schedules (Day 1, 3, 7, 14, 30) and revision results."
      />
      <EmptyState
        icon={RepeatIcon}
        title="Revision Tracker scheduled for Phase 4"
        description="Questions due for review, custom revision scheduling, and revision history tracking will be implemented in Phase 4."
      />
    </div>
  );
}
