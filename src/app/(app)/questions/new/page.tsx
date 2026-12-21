import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { getWorkspaceContext } from "@/lib/auth/session";
import { getTaxonomyOptions } from "@/lib/services/questions";
import { QuestionForm } from "@/components/questions/question-form";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "New Question",
};

export default async function NewQuestionPage() {
  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Create Question"
          description="Add a structured technical interview question with duplicate detection."
        />
        <ErrorState
          title="Supabase is not configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file."
        />
      </div>
    );
  }

  const taxonomy = await getTaxonomyOptions(supabase, userId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Question"
        description="Add a structured technical interview question with automatic duplicate and similarity detection."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/questions" />}
          >
            <ArrowLeftIcon className="size-4" />
            Back
          </Button>
        }
      />

      {!taxonomy.schemaReady ? (
        <ErrorState
          title="Database migrations pending"
          description={`Run supabase/migrations/0001 through 0004 in order (${taxonomy.schemaError ?? "schema not ready"}).`}
        />
      ) : (
        <QuestionForm mode="create" taxonomy={taxonomy} />
      )}
    </div>
  );
}
