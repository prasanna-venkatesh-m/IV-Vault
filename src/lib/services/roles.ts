import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  roleInputSchema,
  slugifyTaxonomyName,
  type RoleFormInput,
} from "@/lib/validation/taxonomy";

export type RoleWithCount = {
  id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  question_count: number;
};

export type RolesListResult = {
  schemaReady: boolean;
  schemaError?: string;
  roles: RoleWithCount[];
};

export type RoleMutationResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

function isUniqueViolation(error: { code?: string; message?: string } | null): boolean {
  return error?.code === "23505" || (error?.message?.includes("duplicate key") ?? false);
}

export async function listRolesWithCounts(
  supabase: SupabaseClient,
  userId: string,
): Promise<RolesListResult> {
  const [roleRes, qrRes, activeQRes] = await Promise.all([
    supabase
      .from("roles")
      .select("id, name, slug, description, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("question_roles")
      .select("role_id, question_id")
      .eq("user_id", userId),
    supabase
      .from("questions")
      .select("id")
      .eq("user_id", userId)
      .is("archived_at", null),
  ]);

  const firstError = roleRes.error ?? qrRes.error ?? activeQRes.error;
  if (firstError) {
    return {
      schemaReady: false,
      schemaError: firstError.message,
      roles: [],
    };
  }

  const activeIds = new Set(
    ((activeQRes.data ?? []) as { id: string }[]).map((q) => q.id),
  );
  const roleCounts = new Map<string, number>();
  for (const row of (qrRes.data ?? []) as { role_id: string; question_id: string }[]) {
    if (!activeIds.has(row.question_id)) continue;
    roleCounts.set(row.role_id, (roleCounts.get(row.role_id) ?? 0) + 1);
  }

  const roles: RoleWithCount[] = (
    (roleRes.data ?? []) as Omit<RoleWithCount, "question_count">[]
  ).map((r) => ({
    ...r,
    question_count: roleCounts.get(r.id) ?? 0,
  }));

  return { schemaReady: true, roles };
}

export async function createRole(
  supabase: SupabaseClient,
  userId: string,
  rawInput: RoleFormInput,
): Promise<RoleMutationResult> {
  const parsed = roleInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid role details.",
    };
  }

  const { name, description, sortOrder } = parsed.data;
  const slug = slugifyTaxonomyName(name);

  const { data, error } = await supabase
    .from("roles")
    .insert({
      user_id: userId,
      name,
      slug,
      description,
      sort_order: sortOrder,
    })
    .select("id")
    .single();

  if (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: "A role with this name already exists." };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, id: data.id };
}

export async function updateRole(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  rawInput: RoleFormInput,
): Promise<RoleMutationResult> {
  const parsed = roleInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid role details.",
    };
  }

  const { name, description, sortOrder } = parsed.data;
  const slug = slugifyTaxonomyName(name);

  const { error } = await supabase
    .from("roles")
    .update({
      name,
      slug,
      description,
      sort_order: sortOrder,
    })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: "Another role with this name already exists." };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, id };
}

export async function deleteRole(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("roles")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
