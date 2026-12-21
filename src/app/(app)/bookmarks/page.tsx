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
  title: "Bookmarks",
};

export default async function BookmarksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const filters = parseQuestionSearchParams(rawParams, { bookmarkedOnly: true });
  const { userId, supabase, configured } = await getWorkspaceContext();

  if (!configured || !supabase) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Bookmarks"
          description="Quickly access saved questions and personal notes."
        />
        <ErrorState
          title="Supabase is not configured"
          description="Configure your Supabase environment variables to access bookmarked questions."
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
        title="Bookmarks"
        description="Quickly access saved questions and personal notes."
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
        basePath="/bookmarks"
        hideBookmarkToggle
      />
    </div>
  );
}
