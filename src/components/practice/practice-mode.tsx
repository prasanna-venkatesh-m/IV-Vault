"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  CircleDotIcon,
  EyeIcon,
  ListRestartIcon,
  PlayCircleIcon,
  RotateCcwIcon,
  TrophyIcon,
  XCircleIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  completePracticeSessionAction,
  startPracticeSessionAction,
} from "@/lib/actions/practice";
import type { PracticeFilters, PracticeQuestion } from "@/lib/services/practice";
import type { TaxonomyOptions } from "@/lib/services/questions";
import {
  QUESTION_DIFFICULTIES,
  QUESTION_PRIORITIES,
  LEARNING_STATUSES,
  type QuestionDifficulty,
  type QuestionPriority,
  type LearningStatus,
} from "@/lib/validation/question";
import {
  DIFFICULTY_LABELS,
  DifficultyBadge,
  LEARNING_STATUS_LABELS,
  PRIORITY_LABELS,
  PriorityBadge,
} from "@/components/questions/question-badges";
import { CodeBlock } from "@/components/shared/code-block";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// ─── Types ───────────────────────────────────────────────────────────────────

type Grade = "correct" | "partial" | "incorrect";

type GradedQuestion = {
  question: PracticeQuestion;
  grade: Grade;
};

type Phase = "setup" | "session" | "summary";

// ─── Grade config ─────────────────────────────────────────────────────────────

const GRADE_CONFIG: Record<
  Grade,
  { label: string; icon: typeof CheckCircle2Icon; className: string; bg: string }
> = {
  correct: {
    label: "Got it",
    icon: CheckCircle2Icon,
    className: "text-emerald-600 dark:text-emerald-400",
    bg: "border-emerald-500/30 bg-emerald-500/10",
  },
  partial: {
    label: "Partially",
    icon: CircleDotIcon,
    className: "text-amber-600 dark:text-amber-400",
    bg: "border-amber-500/30 bg-amber-500/10",
  },
  incorrect: {
    label: "Missed it",
    icon: XCircleIcon,
    className: "text-red-600 dark:text-red-400",
    bg: "border-red-500/30 bg-red-500/10",
  },
};

// ─── Select helper ────────────────────────────────────────────────────────────

const selectCls =
  "flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

// ─── Setup Phase ──────────────────────────────────────────────────────────────

function SetupView({
  taxonomy,
  onStart,
  isPending,
}: {
  taxonomy: TaxonomyOptions;
  onStart: (filters: PracticeFilters) => void;
  isPending: boolean;
}) {
  const [categoryId, setCategoryId] = useState<string>("");
  const [subcategoryId, setSubcategoryId] = useState<string>("");
  const [roleId, setRoleId] = useState<string>("");
  const [priority, setPriority] = useState<string>("");
  const [difficulty, setDifficulty] = useState<string>("");
  const [learningStatus, setLearningStatus] = useState<string>("");
  const [limit, setLimit] = useState<number>(10);

  const filteredSubs = categoryId
    ? taxonomy.subcategories.filter((s) => s.category_id === categoryId)
    : taxonomy.subcategories;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onStart({
      categoryId: categoryId || null,
      subcategoryId: subcategoryId || null,
      roleId: roleId || null,
      priority: (priority as QuestionPriority) || null,
      difficulty: (difficulty as QuestionDifficulty) || null,
      learningStatus: (learningStatus as LearningStatus) || null,
      limit,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configure Your Session</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Category
              </label>
              <select
                aria-label="Category"
                className={selectCls}
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId("");
                }}
              >
                <option value="">All Categories</option>
                {taxonomy.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Subcategory
              </label>
              <select
                aria-label="Subcategory"
                className={selectCls}
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                disabled={filteredSubs.length === 0}
              >
                <option value="">All Subcategories</option>
                {filteredSubs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Role
              </label>
              <select
                aria-label="Role"
                className={selectCls}
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
              >
                <option value="">All Roles</option>
                {taxonomy.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Priority
              </label>
              <select
                aria-label="Priority"
                className={selectCls}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="">Any Priority</option>
                {QUESTION_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Difficulty
              </label>
              <select
                aria-label="Difficulty"
                className={selectCls}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="">Any Difficulty</option>
                {QUESTION_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTY_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Learning Status
              </label>
              <select
                aria-label="Learning Status"
                className={selectCls}
                value={learningStatus}
                onChange={(e) => setLearningStatus(e.target.value)}
              >
                <option value="">Any Status</option>
                {LEARNING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {LEARNING_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Question count */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">
                Questions per session
              </label>
              <span className="text-sm font-semibold tabular-nums">{limit}</span>
            </div>
            <input
              type="range"
              min={3}
              max={50}
              step={1}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>3</span>
              <span>50</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending} size="lg" className="gap-2">
          <PlayCircleIcon className="size-5" />
          {isPending ? "Loading questions…" : "Start Practice Session"}
        </Button>
      </div>
    </form>
  );
}

// ─── Question Card ─────────────────────────────────────────────────────────────

function QuestionCard({
  question,
  index,
  total,
  onGrade,
}: {
  question: PracticeQuestion;
  index: number;
  total: number;
  onGrade: (grade: Grade) => void;
}) {
  const [revealed, setReveal] = useState(false);

  const hasAnswer =
    question.short_answer ||
    question.definition ||
    question.detailed_explanation ||
    question.practical_example ||
    question.code_example;

  return (
    <div className="space-y-5">
      {/* Progress */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Question {index + 1} of {total}
          </span>
          <span>{Math.round(((index) / total) * 100)}% complete</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>
      </div>

      {/* Question */}
      <Card>
        <CardHeader className="space-y-3 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={question.priority} />
            <DifficultyBadge difficulty={question.difficulty} />
            {question.category_name ? (
              <Badge variant="secondary" className="text-[11px]">
                {question.category_name}
                {question.subcategory_name ? ` / ${question.subcategory_name}` : ""}
              </Badge>
            ) : null}
          </div>
          <CardTitle className="font-heading text-lg leading-snug">
            {question.title}
          </CardTitle>
        </CardHeader>

        {!revealed ? (
          <CardContent className="pb-4">
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setReveal(true)}
            >
              <EyeIcon className="size-4" />
              Reveal Answer
            </Button>
          </CardContent>
        ) : (
          <CardContent className="space-y-4 pt-0">
            <div className="rounded-lg border border-border/60 bg-muted/30 p-4 space-y-4">
              {question.short_answer ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Short Answer
                  </p>
                  <p className="text-sm leading-relaxed">{question.short_answer}</p>
                </div>
              ) : null}

              {question.definition ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Definition
                  </p>
                  <MarkdownContent content={question.definition} />
                </div>
              ) : null}

              {question.detailed_explanation ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Explanation
                  </p>
                  <MarkdownContent content={question.detailed_explanation} />
                </div>
              ) : null}

              {question.practical_example ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Practical Example
                  </p>
                  <MarkdownContent content={question.practical_example} />
                </div>
              ) : null}

              {question.code_example ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Code Example
                  </p>
                  <CodeBlock
                    code={question.code_example}
                    language={question.code_language}
                  />
                </div>
              ) : null}

              {!hasAnswer ? (
                <p className="text-sm italic text-muted-foreground">
                  No answer content has been added to this question yet.
                </p>
              ) : null}
            </div>

            {/* Grade buttons */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                How did you do?
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(["correct", "partial", "incorrect"] as Grade[]).map((grade) => {
                  const cfg = GRADE_CONFIG[grade];
                  const Icon = cfg.icon;
                  return (
                    <Button
                      key={grade}
                      variant="outline"
                      className={`flex h-auto flex-col gap-1.5 py-3 ${cfg.bg}`}
                      onClick={() => onGrade(grade)}
                    >
                      <Icon className={`size-5 ${cfg.className}`} />
                      <span className="text-xs font-medium">{cfg.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-xs text-muted-foreground"
                nativeButton={false}
                render={<Link href={`/questions/${question.id}`} target="_blank" />}
              >
                Open full question
                <ChevronRightIcon className="size-3.5" />
              </Button>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}

// ─── Summary Phase ────────────────────────────────────────────────────────────

function SummaryView({
  graded,
  onRestart,
}: {
  graded: GradedQuestion[];
  onRestart: () => void;
}) {
  const correct = graded.filter((g) => g.grade === "correct").length;
  const partial = graded.filter((g) => g.grade === "partial").length;
  const incorrect = graded.filter((g) => g.grade === "incorrect").length;
  const total = graded.length;
  const score = Math.round(((correct + partial * 0.5) / total) * 100);

  const scoreColor =
    score >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : score >= 50
        ? "text-amber-600 dark:text-amber-400"
        : "text-red-600 dark:text-red-400";

  return (
    <div className="space-y-6">
      {/* Score card */}
      <Card>
        <CardContent className="pt-6 pb-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex size-14 items-center justify-center rounded-full border border-border bg-muted/60">
              <TrophyIcon className="size-7 text-amber-500" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Session Complete
              </p>
              <p className={`mt-1 text-5xl font-bold tabular-nums ${scoreColor}`}>
                {score}%
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {total} question{total === 1 ? "" : "s"} · {correct} got it · {partial} partially · {incorrect} missed
              </p>
            </div>
          </div>

          {/* Bar */}
          <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-muted">
            {correct > 0 ? (
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${(correct / total) * 100}%` }}
              />
            ) : null}
            {partial > 0 ? (
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${(partial / total) * 100}%` }}
              />
            ) : null}
            {incorrect > 0 ? (
              <div
                className="h-full bg-red-500 transition-all"
                style={{ width: `${(incorrect / total) * 100}%` }}
              />
            ) : null}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="inline-block size-2 rounded-full bg-emerald-500" />
              Got it ({correct})
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block size-2 rounded-full bg-amber-400" />
              Partially ({partial})
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block size-2 rounded-full bg-red-500" />
              Missed ({incorrect})
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Per-question breakdown */}
      <div className="space-y-3">
        <h2 className="font-heading text-base font-semibold">Question Breakdown</h2>
        <div className="space-y-2">
          {graded.map(({ question, grade }, i) => {
            const cfg = GRADE_CONFIG[grade];
            const Icon = cfg.icon;
            return (
              <div
                key={question.id}
                className="flex items-start gap-3 rounded-lg border border-border bg-card px-4 py-3"
              >
                <Icon className={`mt-0.5 size-4 shrink-0 ${cfg.className}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground mb-0.5">
                    Q{i + 1} · {cfg.label}
                  </p>
                  <Link
                    href={`/questions/${question.id}`}
                    className="line-clamp-2 text-sm font-medium hover:underline"
                  >
                    {question.title}
                  </Link>
                </div>
                <PriorityBadge priority={question.priority} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Button variant="outline" onClick={onRestart} className="gap-2">
          <ListRestartIcon className="size-4" />
          New Session
        </Button>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            nativeButton={false}
            render={<Link href="/revision" />}
            className="gap-1.5"
          >
            Go to Revision Center
            <ArrowRightIcon className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Root Component ───────────────────────────────────────────────────────────

type PracticeModeProps = {
  taxonomy: TaxonomyOptions;
};

export function PracticeMode({ taxonomy }: PracticeModeProps) {
  const [phase, setPhase] = useState<Phase>("setup");
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [sessionId, setSessionId] = useState<string>("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [graded, setGraded] = useState<GradedQuestion[]>([]);

  const [isStartPending, startTransition] = useTransition();

  function handleSetupStart(filters: PracticeFilters) {
    startTransition(async () => {
      const res = await startPracticeSessionAction(filters);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.questions.length === 0) {
        toast.error("No questions match those filters. Try broadening your selection.");
        return;
      }
      setQuestions(res.questions);
      setSessionId(res.sessionId);
      setCurrentIndex(0);
      setGraded([]);
      setPhase("session");
    });
  }

  function handleGrade(grade: Grade) {
    const question = questions[currentIndex];
    const nextGraded = [...graded, { question, grade }];
    setGraded(nextGraded);

    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      // Session complete — persist and move to summary
      const correct = nextGraded.filter((g) => g.grade === "correct").length;
      const partial = nextGraded.filter((g) => g.grade === "partial").length;
      const incorrect = nextGraded.filter((g) => g.grade === "incorrect").length;
      startTransition(async () => {
        await completePracticeSessionAction(sessionId, { correct, partial, incorrect });
      });
      setPhase("summary");
    }
  }

  function handleRestart() {
    setPhase("setup");
    setQuestions([]);
    setSessionId("");
    setCurrentIndex(0);
    setGraded([]);
  }

  if (phase === "setup") {
    return (
      <SetupView
        taxonomy={taxonomy}
        onStart={handleSetupStart}
        isPending={isStartPending}
      />
    );
  }

  if (phase === "session") {
    return (
      <QuestionCard
        key={currentIndex}
        question={questions[currentIndex]}
        index={currentIndex}
        total={questions.length}
        onGrade={handleGrade}
      />
    );
  }

  return <SummaryView graded={graded} onRestart={handleRestart} />;
}
