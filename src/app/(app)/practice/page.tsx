import type { Metadata } from "next";
import { PlayCircleIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Practice Mode",
};

export default function PracticePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Practice Mode"
        description="Simulate technical interviews filtered by role, category, difficulty, and priority."
      />
      <EmptyState
        icon={PlayCircleIcon}
        title="Interview Practice Mode scheduled for Phase 6"
        description="Interactive question-by-question practice with revealable answers, self-grading, and session summaries will be built in Phase 6."
      />
    </div>
  );
}
