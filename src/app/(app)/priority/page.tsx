import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { getWorkspaceContext } from "@/lib/auth/session";
import { getTaxonomyOptions, searchQuestions } from "@/lib/services/questions";
import { parseQuestionSearchParams } from "@/lib/validation/question-params";
import { QuestionsBrowser } from "@/components/questions/questions-browser";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Priority Questions",
};

export default async function PriorityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;

  // Default to critical priority and priority_desc sort; user can override via filters.
  const filters = parseQuestionSearchParams(rawParams, {
    priority: "critical",
    sortBy: "priority_desc",
  });

  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Priority Questions"
          description="Focus on critical and high-priority interview questions."
        />
        <ErrorState
          title="Supabase is not configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment file to load priority questions."
        />
      </div>
    );
  }

  const [data, taxonomy] = await Promise.all([
    searchQuestions(supabase, userId, filters),
    getTaxonomyOptions(supabase, userId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Priority Questions"
        description="Critical and high-priority questions sorted by urgency."
        actions={
          <Button nativeButton={false} render={<Link href="/questions/new" />}>
            <PlusIcon className="size-4" />
            New Question
          </Button>
        }
      />

      <QuestionsBrowser
        data={data}
        taxonomy={taxonomy}
        filters={filters}
        basePath="/priority"
      />
    </div>
  );
}
