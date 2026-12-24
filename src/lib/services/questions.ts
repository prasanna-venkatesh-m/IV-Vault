import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  detectQuestionDuplicates,
  type DuplicateDetectionResult,
} from "@/lib/services/duplicate-detection";
import {
  questionFilterSchema,
  questionFormSchema,
  type LearningStatus,
  type QuestionDifficulty,
  type QuestionFilterInput,
  type QuestionFormInput,
  type QuestionPriority,
} from "@/lib/validation/question";

export type TaxonomyCategory = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type TaxonomySubcategory = {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type TaxonomyRole = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
};

export type TaxonomyTag = {
  id: string;
  name: string;
  slug: string;
};

export type TaxonomyOptions = {
  schemaReady: boolean;
  schemaError?: string;
  categories: TaxonomyCategory[];
  subcategories: TaxonomySubcategory[];
  roles: TaxonomyRole[];
  tags: TaxonomyTag[];
};

export type QuestionListItem = {
  id: string;
  title: string;
  short_answer: string;
  definition: string;
  detailed_explanation: string;
  practical_example: string;
  category: TaxonomyCategory | null;
  subcategory: TaxonomySubcategory | null;
  roles: TaxonomyRole[];
  tags: TaxonomyTag[];
  priority: QuestionPriority;
  difficulty: QuestionDifficulty;
  learning_status: LearningStatus;
  last_revised_at: string | null;
  next_revision_at: string | null;
  revision_count: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  is_bookmarked: boolean;
};

export type QuestionDetail = QuestionListItem & {
  definition: string;
  detailed_explanation: string;
  practical_example: string;
  code_example: string | null;
  code_language: string | null;
  personal_notes: string;
  source: "manual" | "mcp" | "import";
};

export type SearchQuestionsResult = {
  schemaReady: boolean;
  schemaError?: string;
  items: QuestionListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type MutateQuestionResult =
  | {
      ok: true;
      questionId: string;
      duplicateCheck?: DuplicateDetectionResult;
    }
  | {
      ok: false;
      error: string;
      duplicateCheck?: DuplicateDetectionResult;
    };

function slugifyTag(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "tag";
}

function isUniqueViolation(error: { code?: string; message?: string } | null): boolean {
  return error?.code === "23505" || (error?.message?.includes("duplicate key") ?? false);
}

export async function getTaxonomyOptions(
  supabase: SupabaseClient,
  userId: string,
): Promise<TaxonomyOptions> {
  const [catRes, subRes, roleRes, tagRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("subcategories")
      .select("id, category_id, name, slug, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("roles")
      .select("id, name, slug, sort_order")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("tags")
      .select("id, name, slug")
      .eq("user_id", userId)
      .order("name", { ascending: true }),
  ]);

  const firstError =
    catRes.error ?? subRes.error ?? roleRes.error ?? tagRes.error;
  if (firstError) {
    return {
      schemaReady: false,
      schemaError: firstError.message,
      categories: [],
      subcategories: [],
      roles: [],
      tags: [],
    };
  }

  return {
    schemaReady: true,
    categories: (catRes.data ?? []) as TaxonomyCategory[],
    subcategories: (subRes.data ?? []) as TaxonomySubcategory[],
    roles: (roleRes.data ?? []) as TaxonomyRole[],
    tags: (tagRes.data ?? []) as TaxonomyTag[],
  };
}

export async function searchQuestions(
  supabase: SupabaseClient,
  userId: string,
  rawFilters: QuestionFilterInput,
): Promise<SearchQuestionsResult> {
  const filters = questionFilterSchema.parse(rawFilters);
  const offset = (filters.page - 1) * filters.pageSize;

  const { data, error } = await supabase.rpc("search_questions", {
    p_user_id: userId,
    p_search: filters.search || null,
    p_category_id: filters.categoryId,
    p_subcategory_id: filters.subcategoryId,
    p_role_id: filters.roleId,
    p_priority: filters.priority,
    p_difficulty: filters.difficulty,
    p_learning_status: filters.learningStatus,
    p_bookmarked_only: filters.bookmarkedOnly,
    p_archived_mode: filters.archivedMode,
    p_sort_by: filters.sortBy,
    p_limit: filters.pageSize,
    p_offset: offset,
  });

  if (error) {
    return {
      schemaReady: false,
      schemaError: error.message,
      items: [],
      totalCount: 0,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: 0,
    };
  }

  type RpcRow = {
    id: string;
    title: string;
    short_answer: string;
    category_id: string | null;
    subcategory_id: string | null;
    priority: QuestionPriority;
    difficulty: QuestionDifficulty;
    learning_status: LearningStatus;
    last_revised_at: string | null;
    next_revision_at: string | null;
    revision_count: number;
    archived_at: string | null;
    created_at: string;
    updated_at: string;
    is_bookmarked: boolean;
    total_count: number;
  };

  const rows = (data ?? []) as RpcRow[];
  const totalCount = rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / filters.pageSize));

  if (rows.length === 0) {
    return {
      schemaReady: true,
      items: [],
      totalCount: 0,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: 0,
    };
  }

  const questionIds = rows.map((r) => r.id);
  const [taxonomy, qrRes, qtRes, detailRes] = await Promise.all([
    getTaxonomyOptions(supabase, userId),
    supabase
      .from("question_roles")
      .select("question_id, role_id")
      .eq("user_id", userId)
      .in("question_id", questionIds),
    supabase
      .from("question_tags")
      .select("question_id, tag_id")
      .eq("user_id", userId)
      .in("question_id", questionIds),
    supabase
      .from("questions")
      .select("id, definition, detailed_explanation, practical_example")
      .eq("user_id", userId)
      .in("id", questionIds),
  ]);

  const detailById = new Map(
    ((detailRes.data ?? []) as {
      id: string;
      definition: string | null;
      detailed_explanation: string | null;
      practical_example: string | null;
    }[]).map((d) => [d.id, d]),
  );

  const categoryMap = new Map(taxonomy.categories.map((c) => [c.id, c]));
  const subcategoryMap = new Map(taxonomy.subcategories.map((s) => [s.id, s]));
  const roleMap = new Map(taxonomy.roles.map((r) => [r.id, r]));
  const tagMap = new Map(taxonomy.tags.map((t) => [t.id, t]));

  const rolesByQuestion = new Map<string, TaxonomyRole[]>();
  for (const row of (qrRes.data ?? []) as { question_id: string; role_id: string }[]) {
    const role = roleMap.get(row.role_id);
    if (!role) continue;
    const list = rolesByQuestion.get(row.question_id) ?? [];
    list.push(role);
    rolesByQuestion.set(row.question_id, list);
  }

  const tagsByQuestion = new Map<string, TaxonomyTag[]>();
  for (const row of (qtRes.data ?? []) as { question_id: string; tag_id: string }[]) {
    const tag = tagMap.get(row.tag_id);
    if (!tag) continue;
    const list = tagsByQuestion.get(row.question_id) ?? [];
    list.push(tag);
    tagsByQuestion.set(row.question_id, list);
  }

  const items: QuestionListItem[] = rows.map((row) => {
    const details = detailById.get(row.id);
    return {
      id: row.id,
      title: row.title,
      short_answer: row.short_answer,
      definition: details?.definition ?? "",
      detailed_explanation: details?.detailed_explanation ?? "",
      practical_example: details?.practical_example ?? "",
      category: row.category_id ? (categoryMap.get(row.category_id) ?? null) : null,
    subcategory: row.subcategory_id
      ? (subcategoryMap.get(row.subcategory_id) ?? null)
      : null,
    roles: rolesByQuestion.get(row.id) ?? [],
    tags: tagsByQuestion.get(row.id) ?? [],
    priority: row.priority,
    difficulty: row.difficulty,
    learning_status: row.learning_status,
    last_revised_at: row.last_revised_at,
    next_revision_at: row.next_revision_at,
    revision_count: row.revision_count,
    archived_at: row.archived_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    is_bookmarked: Boolean(row.is_bookmarked),
  };
  });

  return {
    schemaReady: true,
    items,
    totalCount,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages,
  };
}

export async function getQuestionById(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
): Promise<{ schemaReady: boolean; question: QuestionDetail | null; error?: string }> {
  const [qRes, qrRes, qtRes, noteRes, bmRes, taxonomy] = await Promise.all([
    supabase
      .from("questions")
      .select(
        "id, title, short_answer, definition, detailed_explanation, practical_example, code_example, code_language, category_id, subcategory_id, priority, difficulty, learning_status, last_revised_at, next_revision_at, revision_count, source, archived_at, created_at, updated_at",
      )
      .eq("id", questionId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("question_roles")
      .select("role_id")
      .eq("question_id", questionId)
      .eq("user_id", userId),
    supabase
      .from("question_tags")
      .select("tag_id")
      .eq("question_id", questionId)
      .eq("user_id", userId),
    supabase
      .from("user_notes")
      .select("content")
      .eq("question_id", questionId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("question_bookmarks")
      .select("id")
      .eq("question_id", questionId)
      .eq("user_id", userId)
      .maybeSingle(),
    getTaxonomyOptions(supabase, userId),
  ]);

  if (qRes.error) {
    return { schemaReady: false, question: null, error: qRes.error.message };
  }
  if (!qRes.data) {
    return { schemaReady: true, question: null };
  }

  const row = qRes.data;
  const categoryMap = new Map(taxonomy.categories.map((c) => [c.id, c]));
  const subcategoryMap = new Map(taxonomy.subcategories.map((s) => [s.id, s]));
  const roleMap = new Map(taxonomy.roles.map((r) => [r.id, r]));
  const tagMap = new Map(taxonomy.tags.map((t) => [t.id, t]));

  const roles = ((qrRes.data ?? []) as { role_id: string }[])
    .map((r) => roleMap.get(r.role_id))
    .filter((r): r is TaxonomyRole => Boolean(r));
  const tags = ((qtRes.data ?? []) as { tag_id: string }[])
    .map((t) => tagMap.get(t.tag_id))
    .filter((t): t is TaxonomyTag => Boolean(t));

  return {
    schemaReady: true,
    question: {
      id: row.id,
      title: row.title,
      short_answer: row.short_answer ?? "",
      definition: row.definition ?? "",
      detailed_explanation: row.detailed_explanation ?? "",
      practical_example: row.practical_example ?? "",
      code_example: row.code_example ?? null,
      code_language: row.code_language ?? null,
      category: row.category_id ? (categoryMap.get(row.category_id) ?? null) : null,
      subcategory: row.subcategory_id
        ? (subcategoryMap.get(row.subcategory_id) ?? null)
        : null,
      roles,
      tags,
      priority: row.priority,
      difficulty: row.difficulty,
      learning_status: row.learning_status,
      last_revised_at: row.last_revised_at,
      next_revision_at: row.next_revision_at,
      revision_count: row.revision_count ?? 0,
      source: row.source ?? "manual",
      personal_notes: noteRes.data?.content ?? "",
      is_bookmarked: Boolean(bmRes.data),
      archived_at: row.archived_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
    },
  };
}

async function syncQuestionRelations(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
  roleIds: string[],
  tagNames: string[],
  personalNotes: string,
): Promise<string | null> {
  // 1. Sync roles
  const { error: delRolesErr } = await supabase
    .from("question_roles")
    .delete()
    .eq("question_id", questionId)
    .eq("user_id", userId);
  if (delRolesErr) return delRolesErr.message;

  if (roleIds.length > 0) {
    const uniqueRoleIds = Array.from(new Set(roleIds));
    const { error: insRolesErr } = await supabase.from("question_roles").insert(
      uniqueRoleIds.map((roleId) => ({
        question_id: questionId,
        role_id: roleId,
        user_id: userId,
      })),
    );
    if (insRolesErr) return insRolesErr.message;
  }

  // 2. Sync tags (upsert tags by slug, then replace question_tags)
  const { error: delTagsErr } = await supabase
    .from("question_tags")
    .delete()
    .eq("question_id", questionId)
    .eq("user_id", userId);
  if (delTagsErr) return delTagsErr.message;

  if (tagNames.length > 0) {
    const tagRows = tagNames.map((name) => ({
      user_id: userId,
      name: name.trim(),
      slug: slugifyTag(name),
    }));

    const { error: upsertTagsErr } = await supabase
      .from("tags")
      .upsert(tagRows, { onConflict: "user_id,slug", ignoreDuplicates: true });
    if (upsertTagsErr) return upsertTagsErr.message;

    const { data: resolvedTags, error: fetchTagsErr } = await supabase
      .from("tags")
      .select("id, slug")
      .eq("user_id", userId)
      .in(
        "slug",
        tagRows.map((t) => t.slug),
      );
    if (fetchTagsErr) return fetchTagsErr.message;

    const tagIds = (resolvedTags ?? []).map((t) => t.id as string);
    if (tagIds.length > 0) {
      const { error: insQtErr } = await supabase.from("question_tags").insert(
        tagIds.map((tagId) => ({
          question_id: questionId,
          tag_id: tagId,
          user_id: userId,
        })),
      );
      if (insQtErr) return insQtErr.message;
    }
  }

  // 3. Sync personal notes
  const trimmedNotes = personalNotes.trim();
  if (trimmedNotes.length > 0) {
    const { error: noteErr } = await supabase.from("user_notes").upsert(
      {
        user_id: userId,
        question_id: questionId,
        content: personalNotes,
      },
      { onConflict: "user_id,question_id" },
    );
    if (noteErr) return noteErr.message;
  } else {
    await supabase
      .from("user_notes")
      .delete()
      .eq("question_id", questionId)
      .eq("user_id", userId);
  }

  return null;
}

export async function createQuestion(
  supabase: SupabaseClient,
  userId: string,
  rawInput: QuestionFormInput,
): Promise<MutateQuestionResult> {
  const parsed = questionFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check your question fields.",
    };
  }

  const data = parsed.data;

  // Mandatory centralized server-side duplicate detection
  const dupRes = await detectQuestionDuplicates(supabase, userId, data.title, {
    confirmSimilar: data.confirmSimilar,
  });
  if (!dupRes.ok) {
    return { ok: false, error: dupRes.error };
  }
  if (!dupRes.result.allowedToCreate) {
    return {
      ok: false,
      error: dupRes.result.message,
      duplicateCheck: dupRes.result,
    };
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("questions")
    .insert({
      user_id: userId,
      title: data.title,
      short_answer: data.shortAnswer,
      definition: data.definition,
      detailed_explanation: data.detailedExplanation,
      practical_example: data.practicalExample,
      code_example: data.codeExample,
      code_language: data.codeLanguage,
      category_id: data.categoryId,
      subcategory_id: data.subcategoryId,
      priority: data.priority,
      difficulty: data.difficulty,
      learning_status: data.learningStatus,
      last_revised_at: data.lastRevisedAt,
      next_revision_at: data.nextRevisionAt,
      source: data.source,
    })
    .select("id")
    .single();

  if (insertErr) {
    if (isUniqueViolation(insertErr)) {
      const recheck = await detectQuestionDuplicates(supabase, userId, data.title);
      return {
        ok: false,
        error:
          "An exact duplicate question already exists (blocked by unique index).",
        duplicateCheck: recheck.ok ? recheck.result : undefined,
      };
    }
    return { ok: false, error: insertErr.message };
  }

  const relErr = await syncQuestionRelations(
    supabase,
    userId,
    inserted.id,
    data.roleIds,
    data.tags,
    data.personalNotes,
  );
  if (relErr) {
    return { ok: false, error: relErr };
  }

  return {
    ok: true,
    questionId: inserted.id,
    duplicateCheck: dupRes.result,
  };
}

export async function updateQuestion(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
  rawInput: QuestionFormInput,
): Promise<MutateQuestionResult> {
  const parsed = questionFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check your question fields.",
    };
  }

  const data = parsed.data;

  const dupRes = await detectQuestionDuplicates(supabase, userId, data.title, {
    excludeQuestionId: questionId,
    confirmSimilar: data.confirmSimilar,
  });
  if (!dupRes.ok) {
    return { ok: false, error: dupRes.error };
  }
  if (!dupRes.result.allowedToCreate) {
    return {
      ok: false,
      error: dupRes.result.message,
      duplicateCheck: dupRes.result,
    };
  }

  const { error: updateErr } = await supabase
    .from("questions")
    .update({
      title: data.title,
      short_answer: data.shortAnswer,
      definition: data.definition,
      detailed_explanation: data.detailedExplanation,
      practical_example: data.practicalExample,
      code_example: data.codeExample,
      code_language: data.codeLanguage,
      category_id: data.categoryId,
      subcategory_id: data.subcategoryId,
      priority: data.priority,
      difficulty: data.difficulty,
      learning_status: data.learningStatus,
      last_revised_at: data.lastRevisedAt,
      next_revision_at: data.nextRevisionAt,
    })
    .eq("id", questionId)
    .eq("user_id", userId);

  if (updateErr) {
    if (isUniqueViolation(updateErr)) {
      return {
        ok: false,
        error: "Another active question with this exact normalized title already exists.",
      };
    }
    return { ok: false, error: updateErr.message };
  }

  const relErr = await syncQuestionRelations(
    supabase,
    userId,
    questionId,
    data.roleIds,
    data.tags,
    data.personalNotes,
  );
  if (relErr) {
    return { ok: false, error: relErr };
  }

  return { ok: true, questionId, duplicateCheck: dupRes.result };
}

export async function duplicateQuestion(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
): Promise<MutateQuestionResult> {
  const existing = await getQuestionById(supabase, userId, questionId);
  if (!existing.schemaReady) {
    return { ok: false, error: existing.error ?? "Database error." };
  }
  if (!existing.question) {
    return { ok: false, error: "Original question not found." };
  }

  const q = existing.question;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const suffix = attempt === 1 ? " (Copy)" : ` (Copy ${attempt})`;
    const candidateTitle = `${q.title.slice(0, 500 - suffix.length)}${suffix}`;

    const created = await createQuestion(supabase, userId, {
      title: candidateTitle,
      shortAnswer: q.short_answer,
      definition: q.definition,
      detailedExplanation: q.detailed_explanation,
      practicalExample: q.practical_example,
      codeExample: q.code_example,
      codeLanguage: q.code_language,
      categoryId: q.category?.id ?? null,
      subcategoryId: q.subcategory?.id ?? null,
      roleIds: q.roles.map((r) => r.id),
      tags: q.tags.map((t) => t.name),
      priority: q.priority,
      difficulty: q.difficulty,
      learningStatus: q.learning_status,
      personalNotes: q.personal_notes,
      lastRevisedAt: q.last_revised_at,
      nextRevisionAt: q.next_revision_at,
      confirmSimilar: true,
      source: "manual",
    });

    if (created.ok) return created;
    if (created.duplicateCheck?.classification !== "exact_duplicate") {
      return created;
    }
  }

  return { ok: false, error: "Could not generate a unique duplicate title." };
}

export async function setQuestionArchived(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
  archived: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("questions")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", questionId)
    .eq("user_id", userId);

  if (error) {
    if (!archived && isUniqueViolation(error)) {
      return {
        ok: false,
        error: "An active question with the same normalized title already exists.",
      };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function deleteQuestion(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("questions")
    .delete()
    .eq("id", questionId)
    .eq("user_id", userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function toggleQuestionBookmark(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
): Promise<{ ok: true; bookmarked: boolean } | { ok: false; error: string }> {
  const { data: existing, error: fetchErr } = await supabase
    .from("question_bookmarks")
    .select("id")
    .eq("user_id", userId)
    .eq("question_id", questionId)
    .maybeSingle();

  if (fetchErr) return { ok: false, error: fetchErr.message };

  if (existing) {
    const { error } = await supabase
      .from("question_bookmarks")
      .delete()
      .eq("id", existing.id)
      .eq("user_id", userId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, bookmarked: false };
  }

  const { error } = await supabase.from("question_bookmarks").insert({
    user_id: userId,
    question_id: questionId,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, bookmarked: true };
}

export async function updateLearningStatus(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
  learningStatus: LearningStatus,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("questions")
    .update({ learning_status: learningStatus })
    .eq("id", questionId)
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateQuestionNotes(
  supabase: SupabaseClient,
  userId: string,
  questionId: string,
  content: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (content.trim().length === 0) {
    const { error } = await supabase
      .from("user_notes")
      .delete()
      .eq("user_id", userId)
      .eq("question_id", questionId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  const { error } = await supabase.from("user_notes").upsert(
    { user_id: userId, question_id: questionId, content },
    { onConflict: "user_id,question_id" },
  );
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
