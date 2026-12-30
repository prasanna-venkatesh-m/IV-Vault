"use server";

import { revalidatePath } from "next/cache";
import { getWorkspaceContext } from "@/lib/auth/session";
import { addDays, nextIntervalDays, type RevisionResult } from "@/lib/services/revision";

export type RecordRevisionResult =
  | { ok: true; nextRevisionAt: string }
  | { ok: false; error: string };

export async function recordRevisionAction(
  questionId: string,
  result: RevisionResult,
  notes?: string,
): Promise<RecordRevisionResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  // Fetch current revision_count to calculate next interval
  const { data: qRow, error: fetchErr } = await supabase
    .from("questions")
    .select("revision_count")
    .eq("id", questionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchErr) return { ok: false, error: fetchErr.message };
  if (!qRow) return { ok: false, error: "Question not found." };

  const now = new Date();
  const newCount = (qRow.revision_count ?? 0) + 1;
  const intervalDays = nextIntervalDays(newCount, result);
  const nextAt = addDays(now, intervalDays);
  const nextAtIso = nextAt.toISOString();

  // Write history entry
  const { error: histErr } = await supabase.from("revision_history").insert({
    user_id: userId,
    question_id: questionId,
    result,
    revised_at: now.toISOString(),
    scheduled_next_at: nextAtIso,
    notes: notes?.trim() ?? "",
  });
  if (histErr) return { ok: false, error: histErr.message };

  // Update the question itself
  const { error: updateErr } = await supabase
    .from("questions")
    .update({
      last_revised_at: now.toISOString(),
      next_revision_at: nextAtIso,
      revision_count: newCount,
      last_revision_result: result,
      learning_status:
        result === "remembered"
          ? "learned"
          : result === "partially_remembered"
            ? "learning"
            : "not_started",
    })
    .eq("id", questionId)
    .eq("user_id", userId);

  if (updateErr) return { ok: false, error: updateErr.message };

  revalidatePath("/revision");
  revalidatePath("/dashboard");
  revalidatePath("/questions");
  revalidatePath(`/questions/${questionId}`);

  return { ok: true, nextRevisionAt: nextAtIso };
}

export async function scheduleRevisionAction(
  questionId: string,
  nextRevisionAt: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const date = new Date(nextRevisionAt);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: "Invalid date." };
  }

  const { error } = await supabase
    .from("questions")
    .update({ next_revision_at: date.toISOString() })
    .eq("id", questionId)
    .eq("user_id", userId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/revision");
  revalidatePath("/dashboard");
  revalidatePath(`/questions/${questionId}`);

  return { ok: true };
}
