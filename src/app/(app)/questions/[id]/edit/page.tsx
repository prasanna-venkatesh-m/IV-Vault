import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getWorkspaceContext } from "@/lib/auth/session";
import { getQuestionById, getTaxonomyOptions } from "@/lib/services/questions";
import { QuestionForm } from "@/components/questions/question-form";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Edit Question",
};

export default async function EditQuestionPage({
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
        description="Configure your Supabase environment variables to edit questions."
      />
    );
  }

  const [questionRes, taxonomy] = await Promise.all([
    getQuestionById(supabase, userId, id),
    getTaxonomyOptions(supabase, userId),
  ]);

  if (!questionRes.schemaReady) {
    return (
      <ErrorState
        title="Unable to load question"
        description={questionRes.error ?? "Database migrations may be pending."}
      />
    );
  }

  if (!questionRes.question) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit Question"
        description="Update question details, taxonomy, tags, and revision metadata."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/questions/${id}`} />}
          >
            <ArrowLeftIcon className="size-4" />
            Back to Question
          </Button>
        }
      />

      <QuestionForm
        mode="edit"
        taxonomy={taxonomy}
        initialQuestion={questionRes.question}
      />
    </div>
  );
}
