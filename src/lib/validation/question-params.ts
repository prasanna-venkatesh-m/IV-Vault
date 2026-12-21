import {
  ARCHIVED_MODES,
  LEARNING_STATUSES,
  QUESTION_DIFFICULTIES,
  QUESTION_PRIORITIES,
  QUESTION_SORT_OPTIONS,
  questionFilterSchema,
  type QuestionFilterValues,
} from "@/lib/validation/question";

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? "") : (val ?? "");
}

function asEnum<T extends readonly string[]>(
  val: string,
  allowed: T,
): T[number] | null {
  return (allowed as readonly string[]).includes(val) ? (val as T[number]) : null;
}

export function parseQuestionSearchParams(
  params: RawSearchParams,
  overrides?: Partial<QuestionFilterValues>,
): QuestionFilterValues {
  const pageNum = Number.parseInt(first(params.page), 10);

  const parsed = questionFilterSchema.safeParse({
    search: first(params.q),
    categoryId: first(params.category) || null,
    subcategoryId: first(params.subcategory) || null,
    roleId: first(params.role) || null,
    priority: asEnum(first(params.priority), QUESTION_PRIORITIES),
    difficulty: asEnum(first(params.difficulty), QUESTION_DIFFICULTIES),
    learningStatus: asEnum(first(params.status), LEARNING_STATUSES),
    bookmarkedOnly: first(params.bookmarked) === "1",
    archivedMode:
      asEnum(first(params.archived), ARCHIVED_MODES) ?? "active",
    sortBy:
      asEnum(first(params.sort), QUESTION_SORT_OPTIONS) ?? "updated_desc",
    page: Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1,
    pageSize: 12,
    ...overrides,
  });

  if (parsed.success) return parsed.data;
  return questionFilterSchema.parse(overrides ?? {});
}
