"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  BookmarkIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CopyPlusIcon,
  Edit3Icon,
  LibraryIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import {
  archiveQuestionAction,
  deleteQuestionAction,
  duplicateQuestionAction,
  toggleBookmarkAction,
  updateLearningStatusAction,
} from "@/lib/actions/questions";
import type {
  QuestionListItem,
  SearchQuestionsResult,
  TaxonomyOptions,
} from "@/lib/services/questions";
import {
  ARCHIVED_MODES,
  LEARNING_STATUSES,
  QUESTION_DIFFICULTIES,
  QUESTION_PRIORITIES,
  type LearningStatus,
  type QuestionFilterValues,
} from "@/lib/validation/question";
import {
  DIFFICULTY_LABELS,
  DifficultyBadge,
  LEARNING_STATUS_LABELS,
  PRIORITY_LABELS,
  PriorityBadge,
} from "@/components/questions/question-badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type QuestionsBrowserProps = {
  data: SearchQuestionsResult;
  taxonomy: TaxonomyOptions;
  filters: QuestionFilterValues;
  basePath?: string;
  hideBookmarkToggle?: boolean;
};

const selectClassName =
  "flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function QuestionsBrowser({
  data,
  taxonomy,
  filters,
  basePath,
  hideBookmarkToggle = false,
}: QuestionsBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const targetPath = basePath ?? pathname;

  const [isPending, startTransition] = useTransition();
  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [deleteTarget, setDeleteTarget] = useState<QuestionListItem | null>(
    null,
  );

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const filteredSubcategories = useMemo(() => {
    if (!filters.categoryId) return taxonomy.subcategories;
    return taxonomy.subcategories.filter(
      (s) => s.category_id === filters.categoryId,
    );
  }, [taxonomy.subcategories, filters.categoryId]);

  function pushFilters(patch: Partial<QuestionFilterValues>) {
    const next: QuestionFilterValues = {
      ...filters,
      ...patch,
      page: patch.page ?? 1,
    };

    const params = new URLSearchParams();
    if (next.search) params.set("q", next.search);
    if (next.categoryId) params.set("category", next.categoryId);
    if (next.subcategoryId) params.set("subcategory", next.subcategoryId);
    if (next.roleId) params.set("role", next.roleId);
    if (next.priority) params.set("priority", next.priority);
    if (next.difficulty) params.set("difficulty", next.difficulty);
    if (next.learningStatus) params.set("status", next.learningStatus);
    if (next.bookmarkedOnly && !hideBookmarkToggle) params.set("bookmarked", "1");
    if (next.archivedMode !== "active") params.set("archived", next.archivedMode);
    if (next.sortBy !== "updated_desc") params.set("sort", next.sortBy);
    if (next.page > 1) params.set("page", String(next.page));

    const qs = params.toString();
    router.push(qs ? `${targetPath}?${qs}` : targetPath);
  }

  function clearFilters() {
    setSearchDraft("");
    router.push(targetPath);
  }

  function handleBookmark(id: string) {
    startTransition(async () => {
      const res = await toggleBookmarkAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.bookmarked ? "Bookmarked" : "Bookmark removed");
      router.refresh();
    });
  }

  function handleLearningStatusChange(
    item: QuestionListItem,
    learningStatus: LearningStatus,
  ) {
    if (item.learning_status === learningStatus) return;

    startTransition(async () => {
      const res = await updateLearningStatusAction(item.id, learningStatus);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Status updated to ${LEARNING_STATUS_LABELS[learningStatus]}`);
      router.refresh();
    });
  }

  function handleDuplicate(id: string) {
    startTransition(async () => {
      const res = await duplicateQuestionAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Question duplicated");
      router.push(`/questions/${res.questionId}/edit`);
    });
  }

  function handleArchive(item: QuestionListItem) {
    const archived = !item.archived_at;
    startTransition(async () => {
      const res = await archiveQuestionAction(item.id, archived);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(archived ? "Question archived" : "Question restored");
      router.refresh();
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    startTransition(async () => {
      const res = await deleteQuestionAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDeleteTarget(null);
      toast.success("Question deleted");
      router.refresh();
    });
  }

  if (!data.schemaReady) {
    const isNetworkError =
      /fetch failed|enotfound|econnrefused|etimedout|network/i.test(
        data.schemaError ?? "",
      );
    return (
      <ErrorState
        title={
          isNetworkError
            ? "Unable to reach Supabase"
            : "Database migrations pending"
        }
        description={
          isNetworkError
            ? `Could not connect to your Supabase project (${data.schemaError ?? "network error"}). Check your internet/DNS connection and verify NEXT_PUBLIC_SUPABASE_URL in .env (and ensure the Supabase project is active, not paused).`
            : `Your Supabase project is connected, but the Phase 2 & 3 SQL migration is not applied yet (${data.schemaError ?? "missing RPC or tables"}). Run supabase/migrations/0001 through 0004 in order and refresh.`
        }
      />
    );
  }

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.categoryId ||
      filters.subcategoryId ||
      filters.roleId ||
      filters.priority ||
      filters.difficulty ||
      filters.learningStatus ||
      (filters.bookmarkedOnly && !hideBookmarkToggle) ||
      filters.archivedMode !== "active",
  );

  return (
    <div className="space-y-5">
      {/* Search & Filter Controls */}
      <Card>
        <CardContent className="space-y-3 pt-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pushFilters({ search: searchDraft.trim() });
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Search questions, answers, definitions, code..."
                className="pl-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" variant="secondary">
                Search
              </Button>
              {hasActiveFilters ? (
                <Button type="button" variant="ghost" onClick={clearFilters}>
                  <RotateCcwIcon className="size-4" />
                  Reset
                </Button>
              ) : null}
            </div>
          </form>

          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8">
            <select
              aria-label="Filter by category"
              className={selectClassName}
              value={filters.categoryId ?? ""}
              onChange={(e) =>
                pushFilters({
                  categoryId: e.target.value || null,
                  subcategoryId: null,
                })
              }
            >
              <option value="">All Categories</option>
              {taxonomy.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by subcategory"
              className={selectClassName}
              value={filters.subcategoryId ?? ""}
              onChange={(e) =>
                pushFilters({ subcategoryId: e.target.value || null })
              }
            >
              <option value="">All Subcategories</option>
              {filteredSubcategories.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by role"
              className={selectClassName}
              value={filters.roleId ?? ""}
              onChange={(e) => pushFilters({ roleId: e.target.value || null })}
            >
              <option value="">All Roles</option>
              {taxonomy.roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              className={selectClassName}
              value={filters.priority ?? ""}
              onChange={(e) =>
                pushFilters({
                  priority: (e.target.value || null) as QuestionFilterValues["priority"],
                })
              }
            >
              <option value="">All Priorities</option>
              {QUESTION_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by difficulty"
              className={selectClassName}
              value={filters.difficulty ?? ""}
              onChange={(e) =>
                pushFilters({
                  difficulty: (e.target.value || null) as QuestionFilterValues["difficulty"],
                })
              }
            >
              <option value="">All Difficulties</option>
              {QUESTION_DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABELS[d]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by learning status"
              className={selectClassName}
              value={filters.learningStatus ?? ""}
              onChange={(e) =>
                pushFilters({
                  learningStatus: (e.target.value ||
                    null) as QuestionFilterValues["learningStatus"],
                })
              }
            >
              <option value="">All Statuses</option>
              {LEARNING_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {LEARNING_STATUS_LABELS[s]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter archived state"
              className={selectClassName}
              value={filters.archivedMode}
              onChange={(e) =>
                pushFilters({
                  archivedMode: e.target.value as QuestionFilterValues["archivedMode"],
                })
              }
            >
              {ARCHIVED_MODES.map((m) => (
                <option key={m} value={m}>
                  {m === "active"
                    ? "Active Only"
                    : m === "archived"
                      ? "Archived Only"
                      : "Active + Archived"}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort questions"
              className={selectClassName}
              value={filters.sortBy}
              onChange={(e) =>
                pushFilters({
                  sortBy: e.target.value as QuestionFilterValues["sortBy"],
                })
              }
            >
              <option value="updated_desc">Recently Updated</option>
              <option value="created_desc">Newest First</option>
              <option value="created_asc">Oldest First</option>
              <option value="priority_desc">Highest Priority</option>
              <option value="title_asc">Title (A–Z)</option>
              <option value="title_desc">Title (Z–A)</option>
              <option value="revision_asc">Next Revision Due</option>
              {filters.search ? (
                <option value="relevance">Best Match</option>
              ) : null}
            </select>
          </div>

          {!hideBookmarkToggle ? (
            <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="size-3.5 rounded border-input"
                  checked={filters.bookmarkedOnly}
                  onChange={(e) =>
                    pushFilters({ bookmarkedOnly: e.target.checked })
                  }
                />
                Bookmarked only
              </label>
              <span>
                {data.totalCount}{" "}
                {data.totalCount === 1 ? "question" : "questions"} found
              </span>
            </div>
          ) : (
            <div className="flex justify-end pt-1 text-xs text-muted-foreground">
              <span>
                {data.totalCount}{" "}
                {data.totalCount === 1 ? "question" : "questions"} found
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results List */}
      {data.items.length === 0 ? (
        <EmptyState
          icon={LibraryIcon}
          title={
            hasActiveFilters
              ? "No questions match your filters"
              : "Your question library is empty"
          }
          description={
            hasActiveFilters
              ? "Try broadening your search terms or resetting one or more filters."
              : "Create your first technical interview question with structured answers, code examples, and duplicate detection."
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button nativeButton={false} render={<Link href="/questions/new" />}>
                <PlusIcon className="size-4" />
                Add Question
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4">
          {data.items.map((item) => {
            const isArchived = Boolean(item.archived_at);
            const isExpanded = expandedIds.has(item.id);
            const hasExpandableDetails = Boolean(
              item.short_answer ||
                item.definition ||
                item.detailed_explanation ||
                item.practical_example,
            );
            return (
              <Card
                key={item.id}
                className={isArchived ? "opacity-80" : undefined}
              >
                <CardHeader className="pb-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isArchived ? (
                          <Badge variant="destructive">Archived</Badge>
                        ) : null}
                        <PriorityBadge priority={item.priority} />
                        <DifficultyBadge difficulty={item.difficulty} />
                        <div
                          role="group"
                          aria-label={`Learning status for ${item.title}`}
                          className="inline-flex overflow-hidden rounded-md border border-border bg-background"
                        >
                          {LEARNING_STATUSES.map((status) => (
                            <Button
                              key={status}
                              type="button"
                              size="xs"
                              variant={
                                item.learning_status === status
                                  ? "default"
                                  : "ghost"
                              }
                              disabled={isPending}
                              aria-pressed={item.learning_status === status}
                              onClick={() =>
                                handleLearningStatusChange(item, status)
                              }
                              className="h-6 rounded-none px-2 text-xs"
                            >
                              {LEARNING_STATUS_LABELS[status]}
                            </Button>
                          ))}
                        </div>
                        {item.category ? (
                          <Badge variant="secondary">
                            {item.category.name}
                            {item.subcategory
                              ? ` / ${item.subcategory.name}`
                              : ""}
                          </Badge>
                        ) : null}
                      </div>
                      <CardTitle className="text-base leading-snug">
                        <Link
                          href={`/questions/${item.id}`}
                          className="hover:underline"
                        >
                          {item.title}
                        </Link>
                      </CardTitle>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {hasExpandableDetails ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mr-1 h-8 gap-1 px-2.5 text-xs"
                          onClick={() => toggleExpanded(item.id)}
                          aria-expanded={isExpanded}
                        >
                          {isExpanded ? (
                            <>
                              Show less
                              <ChevronUpIcon className="size-3.5" />
                            </>
                          ) : (
                            <>
                              Show more
                              <ChevronDownIcon className="size-3.5" />
                            </>
                          )}
                        </Button>
                      ) : null}

                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() => handleBookmark(item.id)}
                        aria-label={
                          item.is_bookmarked
                            ? "Remove bookmark"
                            : "Bookmark question"
                        }
                      >
                        <BookmarkIcon
                          className={
                            item.is_bookmarked
                              ? "size-4 fill-current text-primary"
                              : "size-4 text-muted-foreground"
                          }
                        />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        nativeButton={false}
                        render={<Link href={`/questions/${item.id}/edit`} />}
                        aria-label="Edit question"
                      >
                        <Edit3Icon className="size-4 text-muted-foreground" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() => handleDuplicate(item.id)}
                        aria-label="Duplicate question"
                      >
                        <CopyPlusIcon className="size-4 text-muted-foreground" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() => handleArchive(item)}
                        aria-label={
                          isArchived ? "Restore question" : "Archive question"
                        }
                      >
                        {isArchived ? (
                          <ArchiveRestoreIcon className="size-4 text-muted-foreground" />
                        ) : (
                          <ArchiveIcon className="size-4 text-muted-foreground" />
                        )}
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() => setDeleteTarget(item)}
                        aria-label="Delete question"
                      >
                        <Trash2Icon className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                {(item.short_answer ||
                  isExpanded ||
                  item.roles.length > 0 ||
                  item.tags.length > 0) && (
                  <CardContent className="space-y-3 pt-0">
                    {!isExpanded && item.short_answer ? (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {item.short_answer}
                      </p>
                    ) : null}

                    {isExpanded ? (
                      <div className="space-y-4 rounded-lg border border-border/70 bg-muted/25 p-4">
                        <div className="space-y-1">
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Short Answer
                          </h3>
                          {item.short_answer ? (
                            <p className="text-sm leading-relaxed text-foreground">
                              {item.short_answer}
                            </p>
                          ) : (
                            <p className="text-xs italic text-muted-foreground">
                              No short answer added yet.
                            </p>
                          )}
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Definition
                          </h3>
                          {item.definition ? (
                            <MarkdownContent content={item.definition} />
                          ) : (
                            <p className="text-xs italic text-muted-foreground">
                              No definition added yet.
                            </p>
                          )}
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Detailed Explanation
                          </h3>
                          {item.detailed_explanation ? (
                            <MarkdownContent content={item.detailed_explanation} />
                          ) : (
                            <p className="text-xs italic text-muted-foreground">
                              No detailed explanation added yet.
                            </p>
                          )}
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Practical Example
                          </h3>
                          {item.practical_example ? (
                            <MarkdownContent content={item.practical_example} />
                          ) : (
                            <p className="text-xs italic text-muted-foreground">
                              No practical example added yet.
                            </p>
                          )}
                        </div>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.roles.map((r) => (
                        <Badge key={r.id} variant="secondary" className="text-[11px]">
                          {r.name}
                        </Badge>
                      ))}
                      {item.tags.map((t) => (
                        <Badge key={t.id} variant="outline" className="text-[11px]">
                          #{t.name}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {data.totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
          <span>
            Page {data.page} of {data.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={data.page <= 1}
              onClick={() => pushFilters({ page: data.page - 1 })}
            >
              <ChevronLeftIcon className="size-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={data.page >= data.totalPages}
              onClick={() => pushFilters({ page: data.page + 1 })}
            >
              Next
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete question permanently?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        variant="destructive"
        pending={isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
