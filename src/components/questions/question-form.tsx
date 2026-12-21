"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  InfoIcon,
  Loader2Icon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  checkDuplicateQuestionAction,
  createQuestionAction,
  updateQuestionAction,
} from "@/lib/actions/questions";
import type { DuplicateDetectionResult } from "@/lib/services/duplicate-detection";
import type {
  QuestionDetail,
  TaxonomyOptions,
} from "@/lib/services/questions";
import {
  LEARNING_STATUSES,
  QUESTION_DIFFICULTIES,
  QUESTION_PRIORITIES,
  questionFormSchema,
  type QuestionFormInput,
  type QuestionFormValues,
} from "@/lib/validation/question";
import {
  DIFFICULTY_LABELS,
  LEARNING_STATUS_LABELS,
  PRIORITY_LABELS,
} from "@/components/questions/question-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type QuestionFormProps = {
  mode: "create" | "edit";
  taxonomy: TaxonomyOptions;
  initialQuestion?: QuestionDetail;
};

const selectClassName =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

const textareaClassName =
  "flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function QuestionForm({
  mode,
  taxonomy,
  initialQuestion,
}: QuestionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tagInput, setTagInput] = useState("");
  const [serverError, setServerError] = useState<string | null>(null);
  const [dupResult, setDupResult] = useState<DuplicateDetectionResult | null>(
    null,
  );
  const [isCheckingDup, setIsCheckingDup] = useState(false);

  const form = useForm<QuestionFormInput, unknown, QuestionFormValues>({
    resolver: zodResolver(questionFormSchema),
    defaultValues: {
      title: initialQuestion?.title ?? "",
      shortAnswer: initialQuestion?.short_answer ?? "",
      definition: initialQuestion?.definition ?? "",
      detailedExplanation: initialQuestion?.detailed_explanation ?? "",
      practicalExample: initialQuestion?.practical_example ?? "",
      codeExample: initialQuestion?.code_example ?? "",
      codeLanguage: initialQuestion?.code_language ?? "typescript",
      categoryId: initialQuestion?.category?.id ?? "",
      subcategoryId: initialQuestion?.subcategory?.id ?? "",
      roleIds: initialQuestion?.roles.map((r) => r.id) ?? [],
      tags: initialQuestion?.tags.map((t) => t.name) ?? [],
      priority: initialQuestion?.priority ?? "medium",
      difficulty: initialQuestion?.difficulty ?? "intermediate",
      learningStatus: initialQuestion?.learning_status ?? "not_started",
      personalNotes: initialQuestion?.personal_notes ?? "",
      lastRevisedAt: toDateInputValue(initialQuestion?.last_revised_at),
      nextRevisionAt: toDateInputValue(initialQuestion?.next_revision_at),
      confirmSimilar: false,
      source: initialQuestion?.source ?? "manual",
    },
  });

  const watchedTitle = useWatch({ control: form.control, name: "title" });
  const watchedCategoryId = useWatch({
    control: form.control,
    name: "categoryId",
  });
  const watchedRoleIds = useWatch({ control: form.control, name: "roleIds" }) ?? [];
  const watchedTags = useWatch({ control: form.control, name: "tags" }) ?? [];
  const watchedConfirmSimilar = useWatch({
    control: form.control,
    name: "confirmSimilar",
  });

  const filteredSubcategories = useMemo(() => {
    if (!watchedCategoryId) return taxonomy.subcategories;
    return taxonomy.subcategories.filter(
      (s) => s.category_id === watchedCategoryId,
    );
  }, [taxonomy.subcategories, watchedCategoryId]);

  useEffect(() => {
    const trimmed = (watchedTitle ?? "").trim();
    if (trimmed.length < 3) {
      return;
    }

    // Skip duplicate check if editing and title hasn't changed
    if (
      mode === "edit" &&
      initialQuestion &&
      trimmed.toLowerCase() === initialQuestion.title.trim().toLowerCase()
    ) {
      return;
    }

    const timer = setTimeout(async () => {
      setIsCheckingDup(true);
      try {
        const res = await checkDuplicateQuestionAction(
          trimmed,
          initialQuestion?.id,
        );
        if (res.ok) {
          setDupResult(res.result);
        }
      } finally {
        setIsCheckingDup(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [watchedTitle, mode, initialQuestion]);

  function toggleRole(roleId: string) {
    const current = new Set(watchedRoleIds);
    if (current.has(roleId)) {
      current.delete(roleId);
    } else {
      current.add(roleId);
    }
    form.setValue("roleIds", Array.from(current), { shouldDirty: true });
  }

  function addTag(raw: string) {
    const clean = raw.trim();
    if (!clean) return;
    const exists = watchedTags.some(
      (t) => t.toLowerCase() === clean.toLowerCase(),
    );
    if (!exists) {
      form.setValue("tags", [...watchedTags, clean], { shouldDirty: true });
    }
    setTagInput("");
  }

  function removeTag(tag: string) {
    form.setValue(
      "tags",
      watchedTags.filter((t) => t !== tag),
      { shouldDirty: true },
    );
  }

  function onSubmit(values: QuestionFormValues) {
    setServerError(null);
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createQuestionAction(values)
          : await updateQuestionAction(initialQuestion!.id, values);

      if (!result.ok) {
        setServerError(result.error);
        if (result.duplicateCheck) {
          setDupResult(result.duplicateCheck);
        }
        toast.error(result.error);
        return;
      }

      toast.success(
        mode === "create" ? "Question created" : "Question updated",
      );
      router.push(`/questions/${result.questionId}`);
      router.refresh();
    });
  }

  const activeDupResult =
    (watchedTitle ?? "").trim().length >= 3 ? dupResult : null;
  const isExactBlocked = activeDupResult?.classification === "exact_duplicate";
  const needsSimilarConfirm =
    activeDupResult?.classification === "highly_similar" && !watchedConfirmSimilar;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {/* Core Question & Duplicate Detection */}
      <Card>
        <CardHeader>
          <CardTitle>Question &amp; Answer</CardTitle>
          <CardDescription>
            Core interview question, concise answer, and Markdown-formatted
            technical explanations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="q-title">Question Title *</Label>
              {isCheckingDup ? (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2Icon className="size-3 animate-spin" />
                  Checking duplicates...
                </span>
              ) : null}
            </div>
            <Input
              id="q-title"
              placeholder="e.g., What is Dependency Injection and why is it used?"
              disabled={isPending}
              {...form.register("title")}
            />
            {form.formState.errors.title ? (
              <p className="text-xs text-destructive">
                {form.formState.errors.title.message}
              </p>
            ) : null}

            {/* Duplicate Detection Banner */}
            {activeDupResult && activeDupResult.classification !== "no_match" ? (
              <div
                className={
                  activeDupResult.classification === "exact_duplicate"
                    ? "mt-2 space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs"
                    : activeDupResult.classification === "highly_similar"
                      ? "mt-2 space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs"
                      : "mt-2 space-y-2 rounded-lg border border-border bg-muted/50 p-3 text-xs"
                }
              >
                <div className="flex items-start gap-2">
                  {activeDupResult.classification === "exact_duplicate" ? (
                    <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
                  ) : activeDupResult.classification === "highly_similar" ? (
                    <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <InfoIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  )}
                  <div className="space-y-1">
                    <p className="font-medium text-foreground">
                      {activeDupResult.classification === "exact_duplicate"
                        ? "Exact Duplicate Detected (Creation Blocked)"
                        : activeDupResult.classification === "highly_similar"
                          ? "Highly Similar Questions Found"
                          : "Related Questions in Your Vault"}
                    </p>
                    <p className="text-muted-foreground">{activeDupResult.message}</p>
                  </div>
                </div>

                <ul className="space-y-1.5 pl-6">
                  {activeDupResult.matches.map((match) => (
                    <li
                      key={match.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/60 bg-background/80 px-2.5 py-1.5"
                    >
                      <span className="font-medium text-foreground">
                        {match.title}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {match.classification.replace("_", " ")} (
                          {Math.round((match.trgm_similarity ?? 0) * 100)}%)
                        </Badge>
                        <Link
                          href={`/questions/${match.id}`}
                          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                          View
                          <ExternalLinkIcon className="size-3" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>

                {activeDupResult.classification === "highly_similar" ? (
                  <label className="flex cursor-pointer items-center gap-2 pt-1 font-medium text-foreground">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-input"
                      {...form.register("confirmSimilar")}
                    />
                    Confirm: save this as a separate question anyway
                  </label>
                ) : null}
              </div>
            ) : null}

            {activeDupResult?.classification === "no_match" &&
            (watchedTitle ?? "").trim().length >= 3 ? (
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle2Icon className="size-3.5" />
                No duplicate questions found.
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="q-short">Short Answer</Label>
            <textarea
              id="q-short"
              rows={2}
              className={textareaClassName}
              placeholder="Concise 1–3 sentence interview-ready answer..."
              disabled={isPending}
              {...form.register("shortAnswer")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="q-definition">Definition (Markdown supported)</Label>
            <textarea
              id="q-definition"
              rows={3}
              className={textareaClassName}
              placeholder="Formal technical definition..."
              disabled={isPending}
              {...form.register("definition")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="q-explanation">
              Detailed Explanation (Markdown supported)
            </Label>
            <textarea
              id="q-explanation"
              rows={6}
              className={textareaClassName}
              placeholder="Deep dive, trade-offs, internal behavior, bullet points..."
              disabled={isPending}
              {...form.register("detailedExplanation")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="q-practical">
              Practical Example (Markdown supported)
            </Label>
            <textarea
              id="q-practical"
              rows={4}
              className={textareaClassName}
              placeholder="Real-world scenario or production use case..."
              disabled={isPending}
              {...form.register("practicalExample")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="q-lang">Code Language</Label>
              <Input
                id="q-lang"
                placeholder="e.g. typescript, csharp, sql"
                disabled={isPending}
                {...form.register("codeLanguage")}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="q-code">Code Example</Label>
              <textarea
                id="q-code"
                rows={6}
                className={`${textareaClassName} font-mono text-xs`}
                placeholder="Paste a clean, focused code snippet..."
                disabled={isPending}
                {...form.register("codeExample")}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Taxonomy & Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Classification &amp; Study Metadata</CardTitle>
          <CardDescription>
            Categorize by domain, target roles, tags, priority, difficulty, and
            revision schedule.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-category">Category</Label>
              <select
                id="q-category"
                className={selectClassName}
                disabled={isPending}
                {...form.register("categoryId", {
                  onChange: () => {
                    form.setValue("subcategoryId", "");
                  },
                })}
              >
                <option value="">Uncategorized</option>
                {taxonomy.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="q-subcategory">Subcategory</Label>
              <select
                id="q-subcategory"
                className={selectClassName}
                disabled={isPending || filteredSubcategories.length === 0}
                {...form.register("subcategoryId")}
              >
                <option value="">None</option>
                {filteredSubcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="q-priority">Priority</Label>
              <select
                id="q-priority"
                className={selectClassName}
                disabled={isPending}
                {...form.register("priority")}
              >
                {QUESTION_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="q-difficulty">Difficulty</Label>
              <select
                id="q-difficulty"
                className={selectClassName}
                disabled={isPending}
                {...form.register("difficulty")}
              >
                {QUESTION_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTY_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="q-status">Learning Status</Label>
              <select
                id="q-status"
                className={selectClassName}
                disabled={isPending}
                {...form.register("learningStatus")}
              >
                {LEARNING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {LEARNING_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Roles Multi-select */}
          <div className="space-y-2">
            <Label>Related Roles</Label>
            <div className="flex flex-wrap gap-2">
              {taxonomy.roles.map((role) => {
                const selected = watchedRoleIds.includes(role.id);
                return (
                  <button
                    key={role.id}
                    type="button"
                    disabled={isPending}
                    onClick={() => toggleRole(role.id)}
                    className={
                      selected
                        ? "inline-flex items-center rounded-md border border-primary bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground transition-colors"
                        : "inline-flex items-center rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    }
                  >
                    {role.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tags Input */}
          <div className="space-y-2">
            <Label htmlFor="q-tag-input">Tags</Label>
            <div className="flex gap-2">
              <Input
                id="q-tag-input"
                value={tagInput}
                placeholder="Type a tag and press Enter (e.g. SOLID, EF Core)"
                disabled={isPending}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                disabled={isPending || tagInput.trim().length === 0}
                onClick={() => addTag(tagInput)}
              >
                <PlusIcon className="size-4" />
                Add
              </Button>
            </div>

            {watchedTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {watchedTags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1 pr-1">
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                      aria-label={`Remove tag ${tag}`}
                    >
                      <XIcon className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>

          {/* Revision Dates */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-last-rev">Last Revised Date</Label>
              <Input
                id="q-last-rev"
                type="date"
                disabled={isPending}
                {...form.register("lastRevisedAt")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-next-rev">Next Revision Date</Label>
              <Input
                id="q-next-rev"
                type="date"
                disabled={isPending}
                {...form.register("nextRevisionAt")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="q-notes">Personal Notes (Markdown supported)</Label>
            <textarea
              id="q-notes"
              rows={3}
              className={textareaClassName}
              placeholder="Personal reminders, follow-up points, gotchas..."
              disabled={isPending}
              {...form.register("personalNotes")}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => router.back()}
        >
          Cancel
        </Button>

        <Button
          type="submit"
          disabled={isPending || isExactBlocked || needsSimilarConfirm}
        >
          {isPending ? (
            <>
              <Loader2Icon className="size-4 animate-spin" />
              Saving...
            </>
          ) : mode === "create" ? (
            "Create Question"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  );
}
