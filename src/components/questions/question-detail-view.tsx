"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowLeftIcon,
  BookmarkIcon,
  CalendarIcon,
  CopyPlusIcon,
  Edit3Icon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";
import {
  archiveQuestionAction,
  deleteQuestionAction,
  duplicateQuestionAction,
  toggleBookmarkAction,
  updateLearningStatusAction,
  updateQuestionNotesAction,
} from "@/lib/actions/questions";
import type { QuestionDetail } from "@/lib/services/questions";
import {
  LEARNING_STATUSES,
  type LearningStatus,
} from "@/lib/validation/question";
import {
  DifficultyBadge,
  LEARNING_STATUS_LABELS,
  LearningStatusBadge,
  PriorityBadge,
} from "@/components/questions/question-badges";
import { CodeBlock } from "@/components/shared/code-block";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type QuestionDetailViewProps = {
  question: QuestionDetail;
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function QuestionDetailView({ question }: QuestionDetailViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [bookmarked, setBookmarked] = useState(question.is_bookmarked);
  const [learningStatus, setLearningStatus] = useState<LearningStatus>(
    question.learning_status,
  );
  const [notes, setNotes] = useState(question.personal_notes);
  const [editingNotes, setEditingNotes] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const isArchived = Boolean(question.archived_at);

  function handleBookmark() {
    startTransition(async () => {
      const res = await toggleBookmarkAction(question.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setBookmarked(res.bookmarked);
      toast.success(res.bookmarked ? "Added to bookmarks" : "Removed bookmark");
    });
  }

  function handleStatusChange(nextStatus: LearningStatus) {
    setLearningStatus(nextStatus);
    startTransition(async () => {
      const res = await updateLearningStatusAction(question.id, nextStatus);
      if (!res.ok) {
        setLearningStatus(question.learning_status);
        toast.error(res.error);
        return;
      }
      toast.success(`Status updated to ${LEARNING_STATUS_LABELS[nextStatus]}`);
      router.refresh();
    });
  }

  function handleDuplicate() {
    startTransition(async () => {
      const res = await duplicateQuestionAction(question.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Question duplicated");
      router.push(`/questions/${res.questionId}/edit`);
    });
  }

  function handleArchiveToggle() {
    startTransition(async () => {
      const res = await archiveQuestionAction(question.id, !isArchived);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setArchiveOpen(false);
      toast.success(isArchived ? "Question restored" : "Question archived");
      router.refresh();
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const res = await deleteQuestionAction(question.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDeleteOpen(false);
      toast.success("Question deleted");
      router.push("/questions");
      router.refresh();
    });
  }

  function handleSaveNotes() {
    startTransition(async () => {
      const res = await updateQuestionNotesAction(question.id, notes);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setEditingNotes(false);
      toast.success("Personal notes saved");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/questions" />}
        >
          <ArrowLeftIcon className="size-4" />
          Back to All Questions
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={bookmarked ? "default" : "outline"}
            size="sm"
            disabled={isPending}
            onClick={handleBookmark}
          >
            <BookmarkIcon className="size-4" />
            {bookmarked ? "Bookmarked" : "Bookmark"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href={`/questions/${question.id}/edit`} />}
          >
            <Edit3Icon className="size-4" />
            Edit
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleDuplicate}
          >
            <CopyPlusIcon className="size-4" />
            Duplicate
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => setArchiveOpen(true)}
          >
            {isArchived ? (
              <>
                <ArchiveRestoreIcon className="size-4" />
                Restore
              </>
            ) : (
              <>
                <ArchiveIcon className="size-4" />
                Archive
              </>
            )}
          </Button>

          <Button
            variant="destructive"
            size="sm"
            disabled={isPending}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2Icon className="size-4" />
            Delete
          </Button>
        </div>
      </div>

      {/* Question Header Section */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {isArchived ? <Badge variant="destructive">Archived</Badge> : null}
            <PriorityBadge priority={question.priority} />
            <DifficultyBadge difficulty={question.difficulty} />
            <LearningStatusBadge status={learningStatus} />
          </div>
          <CardTitle className="font-heading text-2xl leading-snug tracking-tight">
            {question.title}
          </CardTitle>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content Column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Short Answer */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Short Answer</CardTitle>
            </CardHeader>
            <CardContent>
              {question.short_answer ? (
                <p className="text-sm leading-relaxed text-foreground">
                  {question.short_answer}
                </p>
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  No short answer added yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Definition */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Definition</CardTitle>
            </CardHeader>
            <CardContent>
              {question.definition ? (
                <MarkdownContent content={question.definition} />
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  No definition added yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Detailed Explanation */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Detailed Explanation</CardTitle>
            </CardHeader>
            <CardContent>
              {question.detailed_explanation ? (
                <MarkdownContent content={question.detailed_explanation} />
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  No detailed explanation added yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Practical Example */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Practical Example</CardTitle>
            </CardHeader>
            <CardContent>
              {question.practical_example ? (
                <MarkdownContent content={question.practical_example} />
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  No practical example added yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Code Example */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Code Example</CardTitle>
            </CardHeader>
            <CardContent>
              {question.code_example ? (
                <CodeBlock
                  code={question.code_example}
                  language={question.code_language}
                />
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  No code example added yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Personal Notes */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-base">Personal Notes</CardTitle>
              {!editingNotes ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingNotes(true)}
                >
                  <Edit3Icon className="size-3.5" />
                  Edit Notes
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {editingNotes ? (
                <div className="space-y-3">
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={isPending}
                    placeholder="Add personal reminders or follow-ups..."
                    className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => {
                        setNotes(question.personal_notes);
                        setEditingNotes(false);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={handleSaveNotes}
                    >
                      <SaveIcon className="size-3.5" />
                      Save Notes
                    </Button>
                  </div>
                </div>
              ) : notes ? (
                <MarkdownContent content={notes} />
              ) : (
                <p className="text-sm italic text-muted-foreground">
                  No personal notes yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Metadata Sidebar */}
        <div className="space-y-6">
          {/* Category & Subcategory */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Category &amp; Subcategory
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Category</span>
                <span className="font-medium">
                  {question.category?.name ?? "Uncategorized"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Subcategory</span>
                <span className="font-medium">
                  {question.subcategory?.name ?? "—"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Priority, Difficulty & Learning Status */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Priority, Difficulty &amp; Learning Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Priority</span>
                <PriorityBadge priority={question.priority} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Difficulty</span>
                <DifficultyBadge difficulty={question.difficulty} />
              </div>
              <div className="space-y-1.5 pt-1">
                <span className="text-xs text-muted-foreground">
                  Learning Status
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {LEARNING_STATUSES.map((status) => (
                    <Button
                      key={status}
                      type="button"
                      size="sm"
                      variant={learningStatus === status ? "default" : "outline"}
                      disabled={isPending}
                      onClick={() => handleStatusChange(status)}
                      className="h-7 px-2 text-xs"
                    >
                      {LEARNING_STATUS_LABELS[status]}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Related Roles */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Related Roles
              </CardTitle>
            </CardHeader>
            <CardContent>
              {question.roles.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {question.roles.map((role) => (
                    <Badge key={role.id} variant="secondary">
                      {role.name}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No roles assigned.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Tags */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Tags
              </CardTitle>
            </CardHeader>
            <CardContent>
              {question.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {question.tags.map((tag) => (
                    <Badge key={tag.id} variant="outline">
                      #{tag.name}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No tags added.</p>
              )}
            </CardContent>
          </Card>

          {/* Dates & Revision */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <CalendarIcon className="size-3.5" />
                Timeline &amp; Revision
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Created</span>
                <span>{formatDate(question.created_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Updated</span>
                <span>{formatDate(question.updated_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Last revised</span>
                <span>{formatDate(question.last_revised_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Next revision</span>
                <span>{formatDate(question.next_revision_at)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={isArchived ? "Restore question?" : "Archive question?"}
        description={
          isArchived
            ? "This will move the question back into your active interview library."
            : "Archived questions are hidden from your active library but can be restored anytime."
        }
        confirmLabel={isArchived ? "Restore" : "Archive"}
        variant="default"
        pending={isPending}
        onConfirm={handleArchiveToggle}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete question permanently?"
        description="This action cannot be undone. All notes, tags, and revision links for this question will be removed."
        confirmLabel="Delete"
        variant="destructive"
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
