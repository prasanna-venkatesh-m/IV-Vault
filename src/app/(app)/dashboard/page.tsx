import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpenCheckIcon,
  BriefcaseIcon,
  ClockIcon,
  FlameIcon,
  FolderTreeIcon,
  LayersIcon,
  LibraryIcon,
  TrendingUpIcon,
} from "lucide-react";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getDashboardOverviewStats } from "@/lib/services/dashboard";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const { user, supabase } = await requireAuthenticatedUser("/dashboard");
  const stats =
    user && supabase
      ? await getDashboardOverviewStats(supabase, user.id)
      : {
          schemaReady: true,
          totalQuestions: 0,
          totalCategories: 0,
          totalRoles: 0,
          learnedQuestions: 0,
          notStartedQuestions: 0,
          pendingRevisionQuestions: 0,
          criticalAndHighQuestions: 0,
        };

  const learnedPercent =
    stats.totalQuestions > 0
      ? Math.round((stats.learnedQuestions / stats.totalQuestions) * 100)
      : 0;

  const metricCards = [
    {
      label: "Total Questions",
      value: stats.totalQuestions,
      icon: LibraryIcon,
      detail: "Active questions in your vault",
    },
    {
      label: "Learned",
      value: stats.learnedQuestions,
      icon: BookOpenCheckIcon,
      detail: `${learnedPercent}% mastery progress`,
    },
    {
      label: "Not Started",
      value: stats.notStartedQuestions,
      icon: LayersIcon,
      detail: "Questions awaiting first study",
    },
    {
      label: "Pending Revision",
      value: stats.pendingRevisionQuestions,
      icon: ClockIcon,
      detail: "Due for spaced repetition review",
    },
    {
      label: "Critical & High Priority",
      value: stats.criticalAndHighQuestions,
      icon: FlameIcon,
      detail: "Top-priority interview topics",
    },
    {
      label: "Categories",
      value: stats.totalCategories,
      icon: FolderTreeIcon,
      detail: "Dynamic technical domains",
    },
    {
      label: "Target Roles",
      value: stats.totalRoles,
      icon: BriefcaseIcon,
      detail: "Configured engineering roles",
    },
    {
      label: "Learning Progress",
      value: `${learnedPercent}%`,
      icon: TrendingUpIcon,
      detail: `${stats.learnedQuestions} of ${stats.totalQuestions} learned`,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Live summary of your interview library, taxonomy, and learning progress."
      />

      {!stats.schemaReady ? (
        <ErrorState
          title="Database migrations pending"
          description="Your Supabase project is connected, but the Interview Vault tables are not available yet. Run the SQL migrations in supabase/migrations/ in order (0001, 0002, 0003) and refresh this page."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metricCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.label}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {card.label}
                    </CardTitle>
                    <Icon className="size-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="font-heading text-2xl font-semibold tracking-tight">
                      {card.value}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {card.detail}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {stats.totalQuestions === 0 ? (
            <EmptyState
              icon={LibraryIcon}
              title="Your vault has no questions yet"
              description="Phase 1 foundation and database schema are ready. Question CRUD, categories management, search, and duplicate detection will be wired in Phases 2 and 3."
              action={
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/settings" />}
                >
                  Check workspace settings
                </Button>
              }
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Library Snapshot</CardTitle>
                <CardDescription>
                  Category-wise distribution and recently added questions will
                  appear here as Question CRUD and Dashboard analytics expand in
                  Phases 2 and 4.
                </CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          )}
        </>
      )}
    </div>
  );
}
