import type { Metadata } from "next";
import { BookmarkIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Bookmarks",
};

export default function BookmarksPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookmarks"
        description="Quickly access saved questions and personal notes."
      />
      <EmptyState
        icon={BookmarkIcon}
        title="Bookmarks & Personal Notes scheduled for Phase 4"
        description="Save questions, filter bookmarks by category and role, and maintain private study notes."
      />
    </div>
  );
}
