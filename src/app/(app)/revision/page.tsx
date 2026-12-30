import type { Metadata } from "next";
import { getWorkspaceContext } from "@/lib/auth/session";
import { getRevisionCenterData } from "@/lib/services/revision";
import { RevisionCenter } from "@/components/revision/revision-center";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Revision Center",
};

export default async function RevisionPage() {
  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Revision Center"
          description="Spaced repetition queue, revision history, and scheduling."
        />
        <ErrorState
          title="Supabase is not configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file to use the revision tracker."
        />
      </div>
    );
  }

  const data = await getRevisionCenterData(supabase, userId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revision Center"
        description="Work through questions due for review. Results are saved and the next revision is scheduled automatically."
      />
      <RevisionCenter data={data} />
    </div>
  );
}
