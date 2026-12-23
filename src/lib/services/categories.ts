import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  categoryInputSchema,
  slugifyTaxonomyName,
  subcategoryInputSchema,
  type CategoryFormInput,
  type SubcategoryFormInput,
} from "@/lib/validation/taxonomy";

export type SubcategoryItem = {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  question_count: number;
};

export type CategoryWithSubcategories = {
  id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  question_count: number;
  subcategories: SubcategoryItem[];
};

export type CategoriesListResult = {
  schemaReady: boolean;
  schemaError?: string;
  categories: CategoryWithSubcategories[];
};

export type TaxonomyMutationResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

function isUniqueViolation(error: { code?: string; message?: string } | null): boolean {
  return error?.code === "23505" || (error?.message?.includes("duplicate key") ?? false);
}

export async function listCategoriesWithDetails(
  supabase: SupabaseClient,
  userId: string,
): Promise<CategoriesListResult> {
  const [catRes, subRes, qRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, description, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("subcategories")
      .select("id, category_id, name, slug, description, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("questions")
      .select("category_id, subcategory_id")
      .eq("user_id", userId)
      .is("archived_at", null),
  ]);

  const firstError = catRes.error ?? subRes.error ?? qRes.error;
  if (firstError) {
    return {
      schemaReady: false,
      schemaError: firstError.message,
      categories: [],
    };
  }

  const categoryCounts = new Map<string, number>();
  const subcategoryCounts = new Map<string, number>();
  for (const row of (qRes.data ?? []) as {
    category_id: string | null;
    subcategory_id: string | null;
  }[]) {
    if (row.category_id) {
      categoryCounts.set(row.category_id, (categoryCounts.get(row.category_id) ?? 0) + 1);
    }
    if (row.subcategory_id) {
      subcategoryCounts.set(
        row.subcategory_id,
        (subcategoryCounts.get(row.subcategory_id) ?? 0) + 1,
      );
    }
  }

  const subsByCategory = new Map<string, SubcategoryItem[]>();
  for (const sub of (subRes.data ?? []) as Omit<SubcategoryItem, "question_count">[]) {
    const list = subsByCategory.get(sub.category_id) ?? [];
    list.push({
      ...sub,
      question_count: subcategoryCounts.get(sub.id) ?? 0,
    });
    subsByCategory.set(sub.category_id, list);
  }

  const categories: CategoryWithSubcategories[] = (
    (catRes.data ?? []) as Omit<
      CategoryWithSubcategories,
      "question_count" | "subcategories"
    >[]
  ).map((cat) => ({
    ...cat,
    question_count: categoryCounts.get(cat.id) ?? 0,
    subcategories: subsByCategory.get(cat.id) ?? [],
  }));

  return { schemaReady: true, categories };
}

export async function createCategory(
  supabase: SupabaseClient,
  userId: string,
  rawInput: CategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const parsed = categoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category details.",
    };
  }

  const { name, description, sortOrder } = parsed.data;
  const slug = slugifyTaxonomyName(name);

  const { data, error } = await supabase
    .from("categories")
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
      return { ok: false, error: "A category with this name already exists." };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, id: data.id };
}

export async function updateCategory(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  rawInput: CategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const parsed = categoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category details.",
    };
  }

  const { name, description, sortOrder } = parsed.data;
  const slug = slugifyTaxonomyName(name);

  const { error } = await supabase
    .from("categories")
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
      return { ok: false, error: "Another category with this name already exists." };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, id };
}

export async function deleteCategory(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function createSubcategory(
  supabase: SupabaseClient,
  userId: string,
  rawInput: SubcategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const parsed = subcategoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid subcategory details.",
    };
  }

  const { categoryId, name, description, sortOrder } = parsed.data;
  const slug = slugifyTaxonomyName(name);

  const { data, error } = await supabase
    .from("subcategories")
    .insert({
      user_id: userId,
      category_id: categoryId,
      name,
      slug,
      description,
      sort_order: sortOrder,
    })
    .select("id")
    .single();

  if (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: "A subcategory with this name already exists in this category.",
      };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, id: data.id };
}

export async function updateSubcategory(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  rawInput: SubcategoryFormInput,
): Promise<TaxonomyMutationResult> {
  const parsed = subcategoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid subcategory details.",
    };
  }

  const { categoryId, name, description, sortOrder } = parsed.data;
  const slug = slugifyTaxonomyName(name);

  const { error } = await supabase
    .from("subcategories")
    .update({
      category_id: categoryId,
      name,
      slug,
      description,
      sort_order: sortOrder,
    })
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        error: "Another subcategory with this name already exists in this category.",
      };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, id };
}

export async function deleteSubcategory(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("subcategories")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
