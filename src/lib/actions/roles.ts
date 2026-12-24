"use server";

import { revalidatePath } from "next/cache";
import { getWorkspaceContext } from "@/lib/auth/session";
import {
  createRole,
  deleteRole,
  updateRole,
  type RoleMutationResult,
} from "@/lib/services/roles";
import type { RoleFormInput } from "@/lib/validation/taxonomy";

function revalidateRolePaths() {
  revalidatePath("/roles");
  revalidatePath("/dashboard");
  revalidatePath("/questions");
  revalidatePath("/questions/new");
  revalidatePath("/bookmarks");
}

export async function createRoleAction(
  input: RoleFormInput,
): Promise<RoleMutationResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await createRole(supabase, userId, input);
  if (res.ok) revalidateRolePaths();
  return res;
}

export async function updateRoleAction(
  id: string,
  input: RoleFormInput,
): Promise<RoleMutationResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await updateRole(supabase, userId, id, input);
  if (res.ok) revalidateRolePaths();
  return res;
}

export async function deleteRoleAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await deleteRole(supabase, userId, id);
  if (res.ok) revalidateRolePaths();
  return res;
}
