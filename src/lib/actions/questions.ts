"use server";

import { revalidatePath } from "next/cache";
import { getWorkspaceContext } from "@/lib/auth/session";
import {
  detectQuestionDuplicates,
  type DuplicateDetectionResult,
} from "@/lib/services/duplicate-detection";
import {
  createQuestion,
  deleteQuestion,
  duplicateQuestion,
  setQuestionArchived,
  toggleQuestionBookmark,
  updateLearningStatus,
  updateQuestion,
  updateQuestionNotes,
  type MutateQuestionResult,
} from "@/lib/services/questions";
import type { LearningStatus, QuestionFormInput } from "@/lib/validation/question";

function revalidateQuestionPaths(questionId?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/questions");
  revalidatePath("/bookmarks");
  revalidatePath("/priority");
  if (questionId) {
    revalidatePath(`/questions/${questionId}`);
    revalidatePath(`/questions/${questionId}/edit`);
  }
}

export async function checkDuplicateQuestionAction(
  title: string,
  excludeQuestionId?: string,
): Promise<
  { ok: true; result: DuplicateDetectionResult } | { ok: false; error: string }
> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  return detectQuestionDuplicates(supabase, userId, title, { excludeQuestionId });
}

export async function createQuestionAction(
  input: QuestionFormInput,
): Promise<MutateQuestionResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await createQuestion(supabase, userId, input);
  if (result.ok) {
    revalidateQuestionPaths(result.questionId);
  }
  return result;
}

export async function updateQuestionAction(
  questionId: string,
  input: QuestionFormInput,
): Promise<MutateQuestionResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await updateQuestion(supabase, userId, questionId, input);
  if (result.ok) {
    revalidateQuestionPaths(questionId);
  }
  return result;
}

export async function duplicateQuestionAction(
  questionId: string,
): Promise<MutateQuestionResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await duplicateQuestion(supabase, userId, questionId);
  if (result.ok) {
    revalidateQuestionPaths(result.questionId);
  }
  return result;
}

export async function archiveQuestionAction(
  questionId: string,
  archived: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await setQuestionArchived(supabase, userId, questionId, archived);
  if (result.ok) {
    revalidateQuestionPaths(questionId);
  }
  return result;
}

export async function deleteQuestionAction(
  questionId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await deleteQuestion(supabase, userId, questionId);
  if (result.ok) {
    revalidateQuestionPaths(questionId);
  }
  return result;
}

export async function toggleBookmarkAction(
  questionId: string,
): Promise<{ ok: true; bookmarked: boolean } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await toggleQuestionBookmark(supabase, userId, questionId);
  if (result.ok) {
    revalidateQuestionPaths(questionId);
  }
  return result;
}

export async function updateLearningStatusAction(
  questionId: string,
  learningStatus: LearningStatus,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await updateLearningStatus(
    supabase,
    userId,
    questionId,
    learningStatus,
  );
  if (result.ok) {
    revalidateQuestionPaths(questionId);
  }
  return result;
}

export async function updateQuestionNotesAction(
  questionId: string,
  content: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await updateQuestionNotes(supabase, userId, questionId, content);
  if (result.ok) {
    revalidateQuestionPaths(questionId);
  }
  return result;
}
