import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  LearningStatus,
  QuestionDifficulty,
  QuestionPriority,
} from "@/lib/validation/question";

export type DuplicateClassification =
  | "exact_duplicate"
  | "highly_similar"
  | "related_question"
  | "no_match";

export type DuplicateCandidateRow = {
  id: string;
  title: string;
  short_answer: string;
  category_id: string | null;
  priority: QuestionPriority;
  difficulty: QuestionDifficulty;
  learning_status: LearningStatus;
  archived_at: string | null;
  is_exact: boolean;
  trgm_similarity: number;
  fts_rank: number;
};

export type ClassifiedDuplicateMatch = DuplicateCandidateRow & {
  classification: Exclude<DuplicateClassification, "no_match">;
};

export type DuplicateDetectionResult = {
  classification: DuplicateClassification;
  matches: ClassifiedDuplicateMatch[];
  allowedToCreate: boolean;
  requiresConfirmation: boolean;
  message: string;
};

/**
 * Mirrors PostgreSQL public.normalize_question_text(input text).
 * Preserves tech symbols (#, +, .) while stripping punctuation and collapsing whitespace.
 */
export function normalizeQuestionText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9#+.\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function classifyMatch(
  normalizedInput: string,
  candidate: DuplicateCandidateRow,
): Exclude<DuplicateClassification, "no_match"> | null {
  const normalizedCandidate = normalizeQuestionText(candidate.title);
  if (candidate.is_exact || (normalizedInput.length > 0 && normalizedCandidate === normalizedInput)) {
    return "exact_duplicate";
  }

  const sim = Number(candidate.trgm_similarity ?? 0);
  const fts = Number(candidate.fts_rank ?? 0);

  if (sim >= 0.72 || (sim >= 0.58 && fts >= 0.25)) {
    return "highly_similar";
  }

  if (sim >= 0.28 || fts > 0) {
    return "related_question";
  }

  return null;
}

export function evaluateDuplicateCandidates(
  title: string,
  candidates: DuplicateCandidateRow[],
  confirmSimilar = false,
): DuplicateDetectionResult {
  const normalizedInput = normalizeQuestionText(title);
  const classified: ClassifiedDuplicateMatch[] = [];

  for (const candidate of candidates) {
    const cls = classifyMatch(normalizedInput, candidate);
    if (cls) {
      classified.push({ ...candidate, classification: cls });
    }
  }

  const hasExact = classified.some((m) => m.classification === "exact_duplicate");
  if (hasExact) {
    return {
      classification: "exact_duplicate",
      matches: classified,
      allowedToCreate: false,
      requiresConfirmation: false,
      message:
        "An exact duplicate question already exists in your vault. Open or edit the existing question instead.",
    };
  }

  const hasHighlySimilar = classified.some(
    (m) => m.classification === "highly_similar",
  );
  if (hasHighlySimilar) {
    return {
      classification: "highly_similar",
      matches: classified,
      allowedToCreate: confirmSimilar,
      requiresConfirmation: !confirmSimilar,
      message:
        "Very similar questions already exist. Review them below and confirm if you still want to save this as a separate question.",
    };
  }

  if (classified.length > 0) {
    return {
      classification: "related_question",
      matches: classified,
      allowedToCreate: true,
      requiresConfirmation: false,
      message: "Related questions found in your vault.",
    };
  }

  return {
    classification: "no_match",
    matches: [],
    allowedToCreate: true,
    requiresConfirmation: false,
    message: "No duplicate or similar questions found.",
  };
}

export async function detectQuestionDuplicates(
  supabase: SupabaseClient,
  userId: string,
  title: string,
  options?: {
    excludeQuestionId?: string;
    confirmSimilar?: boolean;
    limit?: number;
  },
): Promise<{ ok: true; result: DuplicateDetectionResult } | { ok: false; error: string }> {
  const trimmed = title.trim();
  if (trimmed.length < 3) {
    return {
      ok: true,
      result: evaluateDuplicateCandidates(trimmed, [], options?.confirmSimilar),
    };
  }

  const { data, error } = await supabase.rpc("detect_question_duplicates", {
    p_user_id: userId,
    p_title: trimmed,
    p_exclude_question_id: options?.excludeQuestionId ?? null,
    p_limit: options?.limit ?? 8,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const candidates = (data ?? []) as DuplicateCandidateRow[];
  return {
    ok: true,
    result: evaluateDuplicateCandidates(
      trimmed,
      candidates,
      options?.confirmSimilar ?? false,
    ),
  };
}
