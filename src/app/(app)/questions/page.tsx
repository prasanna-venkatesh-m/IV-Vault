import type { Metadata } from "next";
import { LibraryIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "All Questions",
};

export default function QuestionsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="All Questions"
        description="Browse, filter, search, and manage your technical interview questions."
      />
      <EmptyState
        icon={LibraryIcon}
        title="Question Management scheduled for Phases 2 & 3"
        description="Full CRUD, rich Markdown and code block rendering, multi-filter search, and duplicate detection will be implemented next."
      />
    </div>
  );
}
