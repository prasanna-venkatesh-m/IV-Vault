"use server";

import { revalidatePath } from "next/cache";
import { getWorkspaceContext } from "@/lib/auth/session";
import {
  createCategory,
  createSubcategory,
  deleteCategory,
  deleteSubcategory,
  updateCategory,
  updateSubcategory,
  type TaxonomyMutationResult,
} from "@/lib/services/categories";
import type {
  CategoryFormInput,
  SubcategoryFormInput,
} from "@/lib/validation/taxonomy";

function revalidateTaxonomyPaths() {
  revalidatePath("/categories");
  revalidatePath("/dashboard");
  revalidatePath("/questions");
  revalidatePath("/questions/new");
  revalidatePath("/bookmarks");
}

export async function createCategoryAction(
  input: CategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await createCategory(supabase, userId, input);
  if (res.ok) revalidateTaxonomyPaths();
  return res;
}

export async function updateCategoryAction(
  id: string,
  input: CategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await updateCategory(supabase, userId, id, input);
  if (res.ok) revalidateTaxonomyPaths();
  return res;
}

export async function deleteCategoryAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await deleteCategory(supabase, userId, id);
  if (res.ok) revalidateTaxonomyPaths();
  return res;
}

export async function createSubcategoryAction(
  input: SubcategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await createSubcategory(supabase, userId, input);
  if (res.ok) revalidateTaxonomyPaths();
  return res;
}

export async function updateSubcategoryAction(
  id: string,
  input: SubcategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await updateSubcategory(supabase, userId, id, input);
  if (res.ok) revalidateTaxonomyPaths();
  return res;
}

export async function deleteSubcategoryAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { userId, supabase, configured } = await getWorkspaceContext();
  if (!configured || !supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }
  const res = await deleteSubcategory(supabase, userId, id);
  if (res.ok) revalidateTaxonomyPaths();
  return res;
}
