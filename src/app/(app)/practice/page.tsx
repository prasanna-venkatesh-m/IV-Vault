import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/auth/session";
import { getTaxonomyOptions } from "@/lib/services/questions";
import { PracticeMode } from "@/components/practice/practice-mode";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Practice Mode",
};

export default async function PracticePage() {
  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Practice Mode"
          description="Simulate technical interviews filtered by role, category, difficulty, and priority."
        />
        <ErrorState
          title="Supabase is not configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file to use Practice Mode."
        />
      </div>
    );
  }

  const taxonomy = await getTaxonomyOptions(supabase, userId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Practice Mode"
        description="Pick your filters, work through questions one at a time, reveal answers, and grade yourself."
      />
      <PracticeMode taxonomy={taxonomy} />
    </div>
  );
}
