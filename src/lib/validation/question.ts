import { z } from "zod";

export const QUESTION_PRIORITIES = ["critical", "high", "medium", "low"] as const;
export const QUESTION_DIFFICULTIES = [
  "beginner",
  "intermediate",
  "advanced",
] as const;
export const LEARNING_STATUSES = [
  "not_started",
  "learning",
  "learned",
] as const;
export const QUESTION_SORT_OPTIONS = [
  "updated_desc",
  "created_desc",
  "created_asc",
  "priority_desc",
  "title_asc",
  "title_desc",
  "revision_asc",
  "relevance",
] as const;
export const ARCHIVED_MODES = ["active", "archived", "all"] as const;

export type QuestionPriority = (typeof QUESTION_PRIORITIES)[number];
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];
export type LearningStatus = (typeof LEARNING_STATUSES)[number];
export type QuestionSortOption = (typeof QUESTION_SORT_OPTIONS)[number];
export type ArchivedMode = (typeof ARCHIVED_MODES)[number];

const optionalUuid = z
  .string()
  .uuid()
  .nullable()
  .optional()
  .or(z.literal("").transform(() => null));

const optionalDateString = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((val) => {
    if (!val) return null;
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  });

export const questionFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Question title must be at least 3 characters.")
    .max(500, "Question title must be at most 500 characters."),
  shortAnswer: z.string().trim().max(2000).default(""),
  definition: z.string().trim().max(10000).default(""),
  detailedExplanation: z.string().trim().max(50000).default(""),
  practicalExample: z.string().trim().max(20000).default(""),
  codeExample: z
    .string()
    .max(30000)
    .nullable()
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v : null)),
  codeLanguage: z
    .string()
    .trim()
    .max(50)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null)),
  categoryId: optionalUuid.default(null),
  subcategoryId: optionalUuid.default(null),
  roleIds: z.array(z.string().uuid()).max(20).default([]),
  tags: z
    .array(z.string().trim().min(1).max(60))
    .max(20)
    .default([])
    .transform((items) => {
      const seen = new Set<string>();
      const unique: string[] = [];
      for (const item of items) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(item);
        }
      }
      return unique;
    }),
  priority: z.enum(QUESTION_PRIORITIES).default("medium"),
  difficulty: z.enum(QUESTION_DIFFICULTIES).default("intermediate"),
  learningStatus: z.enum(LEARNING_STATUSES).default("not_started"),
  personalNotes: z.string().max(20000).default(""),
  lastRevisedAt: optionalDateString.default(null),
  nextRevisionAt: optionalDateString.default(null),
  confirmSimilar: z.boolean().default(false),
  source: z.enum(["manual", "mcp", "import"]).default("manual"),
});

export type QuestionFormInput = z.input<typeof questionFormSchema>;
export type QuestionFormValues = z.output<typeof questionFormSchema>;

export const questionFilterSchema = z.object({
  search: z.string().trim().max(200).default(""),
  categoryId: optionalUuid.default(null),
  subcategoryId: optionalUuid.default(null),
  roleId: optionalUuid.default(null),
  priority: z.enum(QUESTION_PRIORITIES).nullable().optional().default(null),
  difficulty: z.enum(QUESTION_DIFFICULTIES).nullable().optional().default(null),
  learningStatus: z.enum(LEARNING_STATUSES).nullable().optional().default(null),
  bookmarkedOnly: z.boolean().default(false),
  archivedMode: z.enum(ARCHIVED_MODES).default("active"),
  sortBy: z.enum(QUESTION_SORT_OPTIONS).default("updated_desc"),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(12),
});

export type QuestionFilterInput = z.input<typeof questionFilterSchema>;
export type QuestionFilterValues = z.output<typeof questionFilterSchema>;
