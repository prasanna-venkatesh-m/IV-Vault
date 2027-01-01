import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import {
  createCategory,
  createSubcategory,
  listCategoriesWithDetails,
  updateCategory,
  updateSubcategory,
} from "@/lib/services/categories";
import {
  createQuestion,
  searchQuestions,
  updateQuestion,
} from "@/lib/services/questions";
import { listRolesWithCounts } from "@/lib/services/roles";

type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

function toolResult(value: unknown, isError = false): ToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
    isError,
  };
}

const optionalUuid = z.string().uuid().nullable().optional();
const optionalDate = z.string().nullable().optional();

const questionInput = {
  title: z.string().trim().min(3).max(500),
  shortAnswer: z.string().trim().max(2000).optional().default(""),
  definition: z.string().trim().max(10000).optional().default(""),
  detailedExplanation: z.string().trim().max(50000).optional().default(""),
  practicalExample: z.string().trim().max(20000).optional().default(""),
  codeExample: z.string().max(30000).nullable().optional(),
  codeLanguage: z.string().trim().max(50).nullable().optional(),
  categoryId: optionalUuid,
  subcategoryId: optionalUuid,
  roleIds: z
    .array(z.string().uuid())
    .min(1, "At least 1 role is required.")
    .max(10, "A question can have at most 10 roles.")
    .describe("Mandatory list of 1 to 10 role UUIDs from get_roles."),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  priority: z.enum(["critical", "high", "medium", "low"]).optional().default("medium"),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).optional().default("intermediate"),
  learningStatus: z.enum(["not_started", "learning", "learned"]).optional().default("not_started"),
  personalNotes: z.string().max(20000).optional().default(""),
  lastRevisedAt: optionalDate,
  nextRevisionAt: optionalDate,
  confirmSimilar: z.boolean().optional().default(false),
};

const taxonomyInput = {
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional().default(""),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
};

export function createMcpServer(supabase: SupabaseClient, userId: string): McpServer {
  const server = new McpServer({
    name: "interview-vault",
    version: "1.0.0",
  });

  server.registerTool(
    "add_question",
    {
      title: "Add question",
      description: "Add one question to the authenticated user's Interview Vault.",
      inputSchema: z.object(questionInput),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async (args) => {
      const result = await createQuestion(supabase, userId, { ...args, source: "mcp" });
      return toolResult(result, !result.ok);
    },
  );

  server.registerTool(
    "add_questions_bulk",
    {
      title: "Add questions in bulk",
      description: "Add multiple questions; existing duplicate/invalid items are reported individually.",
      inputSchema: z.object({
        questions: z.array(z.object(questionInput)).min(1).max(100),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ questions }) => {
      const results = [];
      for (const question of questions) {
        results.push(await createQuestion(supabase, userId, { ...question, source: "mcp" }));
      }
      return toolResult({
        total: results.length,
        created: results.filter((result) => result.ok).length,
        failed: results.filter((result) => !result.ok).length,
        results,
      }, results.every((result) => !result.ok));
    },
  );

  server.registerTool(
    "edit_question",
    {
      title: "Edit question",
      description: "Replace an existing question and its relationships.",
      inputSchema: z.object({ id: z.string().uuid(), ...questionInput }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ id, ...args }) => {
      const result = await updateQuestion(supabase, userId, id, { ...args, source: "mcp" });
      return toolResult(result, !result.ok);
    },
  );

  server.registerTool(
    "get_questions",
    {
      title: "Get questions",
      description: "Retrieve paginated questions from the authenticated user's Interview Vault.",
      inputSchema: z.object({
        search: z.string().trim().max(200).optional().default(""),
        categoryId: optionalUuid,
        subcategoryId: optionalUuid,
        roleId: optionalUuid,
        priority: z.enum(["critical", "high", "medium", "low"]).nullable().optional(),
        difficulty: z.enum(["beginner", "intermediate", "advanced"]).nullable().optional(),
        learningStatus: z.enum(["not_started", "learning", "learned"]).nullable().optional(),
        archivedMode: z.enum(["active", "archived", "all"]).optional().default("active"),
        sortBy: z.enum(["updated_desc", "created_desc", "created_asc", "priority_desc", "title_asc", "title_desc", "revision_asc", "relevance"]).optional().default("updated_desc"),
        page: z.number().int().min(1).optional().default(1),
        pageSize: z.number().int().min(1).max(50).optional().default(12),
      }),
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const result = await searchQuestions(supabase, userId, {
        ...args,
        bookmarkedOnly: false,
      });
      return toolResult(result, !result.schemaReady);
    },
  );

  server.registerTool(
    "add_category",
    {
      title: "Add category",
      description: "Add a category.",
      inputSchema: z.object(taxonomyInput),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async (args) => toolResult(await createCategory(supabase, userId, args)),
  );

  server.registerTool(
    "edit_category",
    {
      title: "Edit category",
      description: "Edit a category.",
      inputSchema: z.object({ id: z.string().uuid(), ...taxonomyInput }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ id, ...args }) => toolResult(await updateCategory(supabase, userId, id, args)),
  );

  server.registerTool(
    "get_categories",
    {
      title: "Get categories",
      description: "Retrieve categories and their subcategories.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => toolResult(await listCategoriesWithDetails(supabase, userId)),
  );

  server.registerTool(
    "add_subcategory",
    {
      title: "Add subcategory",
      description: "Add a subcategory to a category.",
      inputSchema: z.object({ categoryId: z.string().uuid(), ...taxonomyInput }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async (args) => toolResult(await createSubcategory(supabase, userId, args)),
  );

  server.registerTool(
    "edit_subcategory",
    {
      title: "Edit subcategory",
      description: "Edit a subcategory.",
      inputSchema: z.object({ id: z.string().uuid(), categoryId: z.string().uuid(), ...taxonomyInput }),
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ id, ...args }) => toolResult(await updateSubcategory(supabase, userId, id, args)),
  );

  server.registerTool(
    "get_roles",
    {
      title: "Get roles",
      description: "Retrieve all roles available to the authenticated user.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => toolResult(await listRolesWithCounts(supabase, userId)),
  );

  return server;
}
