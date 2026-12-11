import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type DashboardOverviewStats = {
  schemaReady: boolean;
  schemaError?: string;
  totalQuestions: number;
  totalCategories: number;
  totalRoles: number;
  learnedQuestions: number;
  notStartedQuestions: number;
  pendingRevisionQuestions: number;
  criticalAndHighQuestions: number;
};

const EMPTY_STATS: DashboardOverviewStats = {
  schemaReady: true,
  totalQuestions: 0,
  totalCategories: 0,
  totalRoles: 0,
  learnedQuestions: 0,
  notStartedQuestions: 0,
  pendingRevisionQuestions: 0,
  criticalAndHighQuestions: 0,
};

export async function getDashboardOverviewStats(
  supabase: SupabaseClient,
  userId: string,
): Promise<DashboardOverviewStats> {
  const nowIso = new Date().toISOString();

  const [
    totalQuestionsRes,
    totalCategoriesRes,
    totalRolesRes,
    learnedRes,
    notStartedRes,
    pendingRevisionRes,
    priorityRes,
  ] = await Promise.all([
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("archived_at", null),
    supabase
      .from("categories")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("roles")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("archived_at", null)
      .eq("learning_status", "learned"),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("archived_at", null)
      .eq("learning_status", "not_started"),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("archived_at", null)
      .lte("next_revision_at", nowIso),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("archived_at", null)
      .in("priority", ["critical", "high"]),
  ]);

  const firstError =
    totalQuestionsRes.error ??
    totalCategoriesRes.error ??
    totalRolesRes.error ??
    learnedRes.error ??
    notStartedRes.error ??
    pendingRevisionRes.error ??
    priorityRes.error;

  if (firstError) {
    return {
      ...EMPTY_STATS,
      schemaReady: false,
      schemaError: firstError.message,
    };
  }

  return {
    schemaReady: true,
    totalQuestions: totalQuestionsRes.count ?? 0,
    totalCategories: totalCategoriesRes.count ?? 0,
    totalRoles: totalRolesRes.count ?? 0,
    learnedQuestions: learnedRes.count ?? 0,
    notStartedQuestions: notStartedRes.count ?? 0,
    pendingRevisionQuestions: pendingRevisionRes.count ?? 0,
    criticalAndHighQuestions: priorityRes.count ?? 0,
  };
}
