import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  QuestionDifficulty,
  QuestionPriority,
  LearningStatus,
} from "@/lib/validation/question";

// ─── Types ───────────────────────────────────────────────────────────────────

export type PracticeFilters = {
  categoryId?: string | null;
  subcategoryId?: string | null;
  roleId?: string | null;
  priority?: QuestionPriority | null;
  difficulty?: QuestionDifficulty | null;
  learningStatus?: LearningStatus | null;
  limit?: number;
};

export type PracticeQuestion = {
  id: string;
  title: string;
  short_answer: string;
  definition: string;
  detailed_explanation: string;
  practical_example: string;
  code_example: string | null;
  code_language: string | null;
  priority: QuestionPriority;
  difficulty: QuestionDifficulty;
  learning_status: LearningStatus;
  category_name: string | null;
  subcategory_name: string | null;
};

export type PracticeSessionRecord = {
  id: string;
  filters: PracticeFilters;
  total_questions: number;
  correct_count: number;
  partial_count: number;
  incorrect_count: number;
  completed_at: string | null;
  created_at: string;
};

export type StartPracticeResult =
  | { ok: true; questions: PracticeQuestion[]; sessionId: string }
  | { ok: false; error: string };

// ─── Service ─────────────────────────────────────────────────────────────────

export async function startPracticeSession(
  supabase: SupabaseClient,
  userId: string,
  filters: PracticeFilters,
): Promise<StartPracticeResult> {
  const limit = Math.min(Math.max(filters.limit ?? 10, 1), 50);

  // Build question query
  let query = supabase
    .from("questions")
    .select(
      "id, title, short_answer, definition, detailed_explanation, practical_example, code_example, code_language, priority, difficulty, learning_status, category_id, subcategory_id",
    )
    .eq("user_id", userId)
    .is("archived_at", null);

  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.subcategoryId) query = query.eq("subcategory_id", filters.subcategoryId);
  if (filters.priority) query = query.eq("priority", filters.priority);
  if (filters.difficulty) query = query.eq("difficulty", filters.difficulty);
  if (filters.learningStatus) query = query.eq("learning_status", filters.learningStatus);

  if (filters.roleId) {
    // Role filter via subquery — Supabase JS doesn't support joins in a simple
    // .select so we fetch the matching question IDs first.
    const { data: roleRows, error: roleErr } = await supabase
      .from("question_roles")
      .select("question_id")
      .eq("user_id", userId)
      .eq("role_id", filters.roleId);

    if (roleErr) return { ok: false, error: roleErr.message };
    const qIds = (roleRows ?? []).map((r) => (r as { question_id: string }).question_id);
    if (qIds.length === 0) {
      return { ok: true, questions: [], sessionId: "" };
    }
    query = query.in("id", qIds);
  }

  // Random ordering via created_at jitter is good enough without a custom RPC
  const { data: rows, error: qErr } = await query
    .order("created_at", { ascending: false })
    .limit(limit * 3); // over-fetch so we can shuffle

  if (qErr) return { ok: false, error: qErr.message };
  if (!rows || rows.length === 0) return { ok: true, questions: [], sessionId: "" };

  // Client-side shuffle (Fisher-Yates)
  const shuffled = [...rows] as typeof rows;
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const selected = shuffled.slice(0, limit);

  // Resolve category / subcategory names
  const catIds = [...new Set(selected.map((r) => (r as { category_id: string | null }).category_id).filter(Boolean) as string[])];
  const subIds = [...new Set(selected.map((r) => (r as { subcategory_id: string | null }).subcategory_id).filter(Boolean) as string[])];

  const [catRes, subRes] = await Promise.all([
    catIds.length > 0
      ? supabase.from("categories").select("id, name").in("id", catIds)
      : Promise.resolve({ data: [], error: null }),
    subIds.length > 0
      ? supabase.from("subcategories").select("id, name").in("id", subIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const catMap = new Map(((catRes.data ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));
  const subMap = new Map(((subRes.data ?? []) as { id: string; name: string }[]).map((s) => [s.id, s.name]));

  const questions: PracticeQuestion[] = selected.map((r) => {
    const row = r as {
      id: string;
      title: string;
      short_answer: string;
      definition: string;
      detailed_explanation: string;
      practical_example: string;
      code_example: string | null;
      code_language: string | null;
      priority: QuestionPriority;
      difficulty: QuestionDifficulty;
      learning_status: LearningStatus;
      category_id: string | null;
      subcategory_id: string | null;
    };
    return {
      id: row.id,
      title: row.title,
      short_answer: row.short_answer,
      definition: row.definition,
      detailed_explanation: row.detailed_explanation,
      practical_example: row.practical_example,
      code_example: row.code_example,
      code_language: row.code_language,
      priority: row.priority,
      difficulty: row.difficulty,
      learning_status: row.learning_status,
      category_name: row.category_id ? (catMap.get(row.category_id) ?? null) : null,
      subcategory_name: row.subcategory_id ? (subMap.get(row.subcategory_id) ?? null) : null,
    };
  });

  // Create session record (total_questions known at start; counts updated at completion)
  const { data: sessionRow, error: sessErr } = await supabase
    .from("practice_sessions")
    .insert({
      user_id: userId,
      filters: filters as Record<string, unknown>,
      total_questions: questions.length,
      correct_count: 0,
      partial_count: 0,
      incorrect_count: 0,
      completed_at: null,
    })
    .select("id")
    .single();

  if (sessErr) return { ok: false, error: sessErr.message };

  return { ok: true, questions, sessionId: (sessionRow as { id: string }).id };
}

export async function completePracticeSession(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  counts: { correct: number; partial: number; incorrect: number },
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!sessionId) return { ok: true }; // no DB row was created (empty result)

  const { error } = await supabase
    .from("practice_sessions")
    .update({
      correct_count: counts.correct,
      partial_count: counts.partial,
      incorrect_count: counts.incorrect,
      completed_at: new Date().toISOString(),
    })
    .eq("id", sessionId)
    .eq("user_id", userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
