import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWorkspaceContext } from "@/lib/auth/session";
import { getQuestionById } from "@/lib/services/questions";
import { QuestionDetailView } from "@/components/questions/question-detail-view";
import { ErrorState } from "@/components/shared/error-state";

export const metadata: Metadata = {
  title: "Question Details",
};

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <ErrorState
        title="Supabase is not configured"
        description="Configure your Supabase environment variables to view question details."
      />
    );
  }

  const result = await getQuestionById(supabase, userId, id);

  if (!result.schemaReady) {
    return (
      <ErrorState
        title="Unable to load question"
        description={result.error ?? "Database migrations may be pending."}
      />
    );
  }

  if (!result.question) {
    notFound();
  }

  return <QuestionDetailView question={result.question} />;
}
