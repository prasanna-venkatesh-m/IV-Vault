"use server";

import { revalidatePath } from "next/cache";
import { getWorkspaceContext } from "@/lib/auth/session";
import {
  completePracticeSession,
  startPracticeSession,
  type PracticeFilters,
  type StartPracticeResult,
} from "@/lib/services/practice";

export async function startPracticeSessionAction(
  filters: PracticeFilters,
): Promise<StartPracticeResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  return startPracticeSession(supabase, userId, filters);
}

export async function completePracticeSessionAction(
  sessionId: string,
  counts: { correct: number; partial: number; incorrect: number },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const result = await completePracticeSession(supabase, userId, sessionId, counts);
  if (result.ok) {
    revalidatePath("/dashboard");
  }
  return result;
}
