import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { QuestionPriority, QuestionDifficulty, LearningStatus } from "@/lib/validation/question";

export type RevisionResult = "remembered" | "partially_remembered" | "need_to_revise_again";

// Spaced repetition intervals in days, indexed by revision_count after the
// revision being recorded. Count 0 → 1 day, 1 → 3 days, 2 → 7, 3 → 14,
// 4+ → 30 days. A "need_to_revise_again" result resets to interval[0].
const INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;

export function nextIntervalDays(revisionCount: number, result: RevisionResult): number {
  if (result === "need_to_revise_again") return INTERVALS_DAYS[0];
  const idx = Math.min(revisionCount, INTERVALS_DAYS.length - 1);
  return INTERVALS_DAYS[idx];
}

export function addDays(from: Date, days: number): Date {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d;
}

// ─── Types ───────────────────────────────────────────────────────────────────

export type RevisionQueueItem = {
  id: string;
  title: string;
  short_answer: string;
  priority: QuestionPriority;
  difficulty: QuestionDifficulty;
  learning_status: LearningStatus;
  next_revision_at: string;
  last_revised_at: string | null;
  revision_count: number;
  category_name: string | null;
  subcategory_name: string | null;
  /** Minutes overdue (negative means upcoming). */
  minutes_overdue: number;
};

export type RevisionHistoryEntry = {
  id: string;
  question_id: string;
  question_title: string;
  result: RevisionResult;
  revised_at: string;
  scheduled_next_at: string | null;
  notes: string;
};

export type RevisionCenterData = {
  schemaReady: boolean;
  schemaError?: string;
  overdueItems: RevisionQueueItem[];
  dueItems: RevisionQueueItem[];
  upcomingItems: RevisionQueueItem[];
  recentHistory: RevisionHistoryEntry[];
  totalDueCount: number;
  totalOverdueCount: number;
  unscheduledCount: number;
};

// ─── Service ─────────────────────────────────────────────────────────────────

export async function getRevisionCenterData(
  supabase: SupabaseClient,
  userId: string,
): Promise<RevisionCenterData> {
  const now = new Date();
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);
  const in7Days = addDays(now, 7);

  const [dueRes, upcomingRes, historyRes, unscheduledRes] = await Promise.all([
    // Questions due now (next_revision_at <= end of today)
    supabase
      .from("questions")
      .select(
        "id, title, short_answer, priority, difficulty, learning_status, next_revision_at, last_revised_at, revision_count, category_id, subcategory_id",
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .not("next_revision_at", "is", null)
      .lte("next_revision_at", todayEnd.toISOString())
      .order("next_revision_at", { ascending: true })
      .limit(100),

    // Questions due in the next 7 days (after today)
    supabase
      .from("questions")
      .select(
        "id, title, short_answer, priority, difficulty, learning_status, next_revision_at, last_revised_at, revision_count, category_id, subcategory_id",
      )
      .eq("user_id", userId)
      .is("archived_at", null)
      .not("next_revision_at", "is", null)
      .gt("next_revision_at", todayEnd.toISOString())
      .lte("next_revision_at", in7Days.toISOString())
      .order("next_revision_at", { ascending: true })
      .limit(50),

    // 20 most recent revision history entries
    supabase
      .from("revision_history")
      .select("id, question_id, result, revised_at, scheduled_next_at, notes")
      .eq("user_id", userId)
      .order("revised_at", { ascending: false })
      .limit(20),

    // Count of active questions with no revision scheduled
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("archived_at", null)
      .is("next_revision_at", null),
  ]);

  const firstError =
    dueRes.error ?? upcomingRes.error ?? historyRes.error ?? unscheduledRes.error;
  if (firstError) {
    return {
      schemaReady: false,
      schemaError: firstError.message,
      overdueItems: [],
      dueItems: [],
      upcomingItems: [],
      recentHistory: [],
      totalDueCount: 0,
      totalOverdueCount: 0,
      unscheduledCount: 0,
    };
  }

  // Resolve category/subcategory names for due + upcoming items
  const allDueRows = (dueRes.data ?? []) as Array<{
    id: string;
    title: string;
    short_answer: string;
    priority: QuestionPriority;
    difficulty: QuestionDifficulty;
    learning_status: LearningStatus;
    next_revision_at: string;
    last_revised_at: string | null;
    revision_count: number;
    category_id: string | null;
    subcategory_id: string | null;
  }>;

  const upcomingRows = (upcomingRes.data ?? []) as typeof allDueRows;
  const allIds = [...new Set([
    ...allDueRows.flatMap((r) => [r.category_id, r.subcategory_id]),
    ...upcomingRows.flatMap((r) => [r.category_id, r.subcategory_id]),
  ].filter(Boolean) as string[])];

  // Fetch category and subcategory names in one pass each
  const catIds = [...new Set([
    ...allDueRows.map((r) => r.category_id),
    ...upcomingRows.map((r) => r.category_id),
  ].filter(Boolean) as string[])];
  const subIds = [...new Set([
    ...allDueRows.map((r) => r.subcategory_id),
    ...upcomingRows.map((r) => r.subcategory_id),
  ].filter(Boolean) as string[])];

  void allIds; // used indirectly via catIds/subIds

  const [catRes, subRes] = await Promise.all([
    catIds.length > 0
      ? supabase.from("categories").select("id, name").in("id", catIds)
      : Promise.resolve({ data: [], error: null }),
    subIds.length > 0
      ? supabase.from("subcategories").select("id, name").in("id", subIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const catMap = new Map(
    ((catRes.data ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]),
  );
  const subMap = new Map(
    ((subRes.data ?? []) as { id: string; name: string }[]).map((s) => [s.id, s.name]),
  );

  function toQueueItem(row: typeof allDueRows[number]): RevisionQueueItem {
    const nextAt = new Date(row.next_revision_at);
    const minutesOverdue = Math.floor((now.getTime() - nextAt.getTime()) / 60_000);
    return {
      id: row.id,
      title: row.title,
      short_answer: row.short_answer,
      priority: row.priority,
      difficulty: row.difficulty,
      learning_status: row.learning_status,
      next_revision_at: row.next_revision_at,
      last_revised_at: row.last_revised_at,
      revision_count: row.revision_count,
      category_name: row.category_id ? (catMap.get(row.category_id) ?? null) : null,
      subcategory_name: row.subcategory_id ? (subMap.get(row.subcategory_id) ?? null) : null,
      minutes_overdue: minutesOverdue,
    };
  }

  const dueItems = allDueRows.map(toQueueItem);
  const overdueItems = dueItems.filter((i) => i.minutes_overdue > 0);
  const todayItems = dueItems.filter((i) => i.minutes_overdue <= 0);
  const upcomingItems = upcomingRows.map(toQueueItem);

  // Resolve question titles for history entries
  const historyRows = (historyRes.data ?? []) as Array<{
    id: string;
    question_id: string;
    result: RevisionResult;
    revised_at: string;
    scheduled_next_at: string | null;
    notes: string;
  }>;

  const historyQuestionIds = [...new Set(historyRows.map((h) => h.question_id))];
  const titleMap = new Map<string, string>();
  if (historyQuestionIds.length > 0) {
    const { data: titleRows } = await supabase
      .from("questions")
      .select("id, title")
      .in("id", historyQuestionIds);
    for (const r of (titleRows ?? []) as { id: string; title: string }[]) {
      titleMap.set(r.id, r.title);
    }
  }

  const recentHistory: RevisionHistoryEntry[] = historyRows.map((h) => ({
    id: h.id,
    question_id: h.question_id,
    question_title: titleMap.get(h.question_id) ?? "Unknown question",
    result: h.result,
    revised_at: h.revised_at,
    scheduled_next_at: h.scheduled_next_at,
    notes: h.notes,
  }));

  return {
    schemaReady: true,
    overdueItems,
    dueItems: todayItems,
    upcomingItems,
    recentHistory,
    totalDueCount: dueItems.length,
    totalOverdueCount: overdueItems.length,
    unscheduledCount: unscheduledRes.count ?? 0,
  };
}
