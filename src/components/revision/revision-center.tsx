"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  CircleDotIcon,
  ClockIcon,
  RefreshCwIcon,
  XCircleIcon,
} from "lucide-react";
import { toast } from "sonner";
import { recordRevisionAction } from "@/lib/actions/revision";
import type { RevisionCenterData, RevisionQueueItem, RevisionResult } from "@/lib/services/revision";
import {
  DIFFICULTY_LABELS,
  DifficultyBadge,
  PRIORITY_LABELS,
  PriorityBadge,
} from "@/components/questions/question-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / 86_400_000);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays === -1) return "Yesterday";
  if (diffDays < 0) return `${Math.abs(diffDays)} days ago`;
  return `In ${diffDays} days`;
}

function formatOverdue(minutesOverdue: number): string {
  if (minutesOverdue <= 0) return "Due today";
  if (minutesOverdue < 60) return `${minutesOverdue}m overdue`;
  const hours = Math.floor(minutesOverdue / 60);
  if (hours < 24) return `${hours}h overdue`;
  const days = Math.floor(hours / 24);
  return `${days}d overdue`;
}

const RESULT_CONFIG: Record<
  RevisionResult,
  { label: string; icon: typeof CheckCircle2Icon; className: string }
> = {
  remembered: {
    label: "Remembered",
    icon: CheckCircle2Icon,
    className: "text-emerald-600 dark:text-emerald-400",
  },
  partially_remembered: {
    label: "Partially",
    icon: CircleDotIcon,
    className: "text-amber-600 dark:text-amber-400",
  },
  need_to_revise_again: {
    label: "Need to Revise",
    icon: XCircleIcon,
    className: "text-red-600 dark:text-red-400",
  },
};

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  sublabel,
  intent,
}: {
  label: string;
  value: number;
  sublabel?: string;
  intent?: "warning" | "danger" | "muted";
}) {
  const valueClass =
    intent === "danger"
      ? "text-red-600 dark:text-red-400"
      : intent === "warning"
        ? "text-amber-600 dark:text-amber-400"
        : "text-foreground";

  return (
    <Card>
      <CardContent className="pt-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`mt-1 text-3xl font-semibold tabular-nums ${valueClass}`}>
          {value}
        </p>
        {sublabel ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{sublabel}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ─── Queue Item Row ───────────────────────────────────────────────────────────

function QueueItemRow({
  item,
  onRecorded,
}: {
  item: RevisionQueueItem;
  onRecorded: (id: string) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [recorded, setRecorded] = useState(false);

  function handleRecord(result: RevisionResult) {
    startTransition(async () => {
      const res = await recordRevisionAction(item.id, result);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setRecorded(true);
      const cfg = RESULT_CONFIG[result];
      const intervalLabel =
        result === "need_to_revise_again"
          ? "in 1 day"
          : `on ${new Date(res.nextRevisionAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
      toast.success(`${cfg.label} — next revision ${intervalLabel}`);
      onRecorded(item.id);
      router.refresh();
    });
  }

  if (recorded) return null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={item.priority} />
          <DifficultyBadge difficulty={item.difficulty} />
          {item.category_name ? (
            <Badge variant="secondary" className="text-[11px]">
              {item.category_name}
              {item.subcategory_name ? ` / ${item.subcategory_name}` : ""}
            </Badge>
          ) : null}
          <span
            className={`text-xs font-medium ${
              item.minutes_overdue > 1440
                ? "text-red-600 dark:text-red-400"
                : item.minutes_overdue > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-muted-foreground"
            }`}
          >
            {formatOverdue(item.minutes_overdue)}
          </span>
        </div>

        <Link
          href={`/questions/${item.id}`}
          className="line-clamp-2 text-sm font-medium hover:underline"
        >
          {item.title}
        </Link>

        {item.short_answer ? (
          <p className="line-clamp-1 text-xs text-muted-foreground">
            {item.short_answer}
          </p>
        ) : null}

        <p className="text-[11px] text-muted-foreground">
          Revision #{item.revision_count + 1} ·{" "}
          {PRIORITY_LABELS[item.priority]} · {DIFFICULTY_LABELS[item.difficulty]}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {(["remembered", "partially_remembered", "need_to_revise_again"] as RevisionResult[]).map(
          (result) => {
            const cfg = RESULT_CONFIG[result];
            const Icon = cfg.icon;
            return (
              <Button
                key={result}
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => handleRecord(result)}
                className="h-8 gap-1.5 px-2.5 text-xs"
                aria-label={`Mark as ${cfg.label}`}
              >
                <Icon className={`size-3.5 ${cfg.className}`} />
                <span className="hidden sm:inline">{cfg.label}</span>
              </Button>
            );
          },
        )}
      </div>
    </div>
  );
}

// ─── History Row ─────────────────────────────────────────────────────────────

function HistoryRow({
  entry,
}: {
  entry: RevisionCenterData["recentHistory"][number];
}) {
  const cfg = RESULT_CONFIG[entry.result];
  const Icon = cfg.icon;

  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className={`mt-0.5 size-4 shrink-0 ${cfg.className}`} />
      <div className="min-w-0 flex-1">
        <Link
          href={`/questions/${entry.question_id}`}
          className="line-clamp-1 text-sm font-medium hover:underline"
        >
          {entry.question_title}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{cfg.label}</span>
          <span>·</span>
          <span>{new Date(entry.revised_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
          {entry.scheduled_next_at ? (
            <>
              <span>·</span>
              <span>Next: {formatRelativeDate(entry.scheduled_next_at)}</span>
            </>
          ) : null}
        </div>
        {entry.notes ? (
          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground italic">
            {entry.notes}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

type RevisionCenterProps = {
  data: RevisionCenterData;
};

export function RevisionCenter({ data }: RevisionCenterProps) {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());

  function handleRecorded(id: string) {
    setDismissedIds((prev) => new Set([...prev, id]));
  }

  const visibleOverdue = data.overdueItems.filter((i) => !dismissedIds.has(i.id));
  const visibleDue = data.dueItems.filter((i) => !dismissedIds.has(i.id));
  const visibleUpcoming = data.upcomingItems.filter((i) => !dismissedIds.has(i.id));
  const totalVisible = visibleOverdue.length + visibleDue.length;

  return (
    <div className="space-y-8">
      {/* Stats row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Due Today"
          value={data.totalDueCount}
          sublabel={data.totalDueCount === 1 ? "question to review" : "questions to review"}
          intent={data.totalDueCount > 0 ? "warning" : undefined}
        />
        <StatCard
          label="Overdue"
          value={data.totalOverdueCount}
          sublabel={data.totalOverdueCount > 0 ? "past scheduled date" : "nothing overdue"}
          intent={data.totalOverdueCount > 0 ? "danger" : undefined}
        />
        <StatCard
          label="Due This Week"
          value={data.upcomingItems.length}
          sublabel="next 7 days"
        />
        <StatCard
          label="Unscheduled"
          value={data.unscheduledCount}
          sublabel="no revision date set"
          intent={data.unscheduledCount > 0 ? "muted" : undefined}
        />
      </div>

      {/* Due queue */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-semibold">
            Due for Revision
            {totalVisible > 0 ? (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                ({totalVisible})
              </span>
            ) : null}
          </h2>
        </div>

        {totalVisible === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-10 text-center">
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
              <RefreshCwIcon className="size-5" />
            </div>
            <p className="font-heading text-sm font-medium">All caught up</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.unscheduledCount > 0
                ? `${data.unscheduledCount} question${data.unscheduledCount === 1 ? "" : "s"} have no revision date — open them and set a schedule.`
                : "No questions are due right now. Check back later or browse upcoming revisions below."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visibleOverdue.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                  <AlertCircleIcon className="size-3.5" />
                  Overdue ({visibleOverdue.length})
                </div>
                {visibleOverdue.map((item) => (
                  <QueueItemRow
                    key={item.id}
                    item={item}
                    onRecorded={handleRecorded}
                  />
                ))}
              </div>
            ) : null}

            {visibleDue.length > 0 ? (
              <div className="space-y-2">
                {visibleOverdue.length > 0 ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <ClockIcon className="size-3.5" />
                    Due Today ({visibleDue.length})
                  </div>
                ) : null}
                {visibleDue.map((item) => (
                  <QueueItemRow
                    key={item.id}
                    item={item}
                    onRecorded={handleRecorded}
                  />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Upcoming */}
      {visibleUpcoming.length > 0 ? (
        <div className="space-y-3">
          <h2 className="font-heading text-base font-semibold">
            Upcoming This Week
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              ({visibleUpcoming.length})
            </span>
          </h2>
          <div className="space-y-2">
            {visibleUpcoming.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <Link
                    href={`/questions/${item.id}`}
                    className="line-clamp-1 text-sm font-medium hover:underline"
                  >
                    {item.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>{PRIORITY_LABELS[item.priority]}</span>
                    <span>·</span>
                    <span>
                      <CalendarClockIcon className="mr-0.5 inline size-3" />
                      {formatRelativeDate(item.next_revision_at)}
                    </span>
                    <span>·</span>
                    <span>Revision #{item.revision_count + 1}</span>
                  </div>
                </div>
                <ChevronRightIcon className="ml-3 size-4 shrink-0 text-muted-foreground" />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Recent history */}
      {data.recentHistory.length > 0 ? (
        <div className="space-y-3">
          <h2 className="font-heading text-base font-semibold">Recent History</h2>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-sm text-muted-foreground font-normal">
                Last {data.recentHistory.length} revision{data.recentHistory.length === 1 ? "" : "s"}
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {data.recentHistory.map((entry) => (
                <HistoryRow key={entry.id} entry={entry} />
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="font-heading text-base font-semibold">Recent History</h2>
          <p className="text-sm text-muted-foreground">
            No revisions recorded yet. Work through the queue above and results will appear here.
          </p>
        </div>
      )}
    </div>
  );
}
