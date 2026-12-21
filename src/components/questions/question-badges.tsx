import { Badge } from "@/components/ui/badge";
import type {
  LearningStatus,
  QuestionDifficulty,
  QuestionPriority,
} from "@/lib/validation/question";

export const PRIORITY_LABELS: Record<QuestionPriority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const LEARNING_STATUS_LABELS: Record<LearningStatus, string> = {
  not_started: "Not Started",
  learning: "Learning",
  learned: "Learned",
};

const PRIORITY_CLASS: Record<QuestionPriority, string> = {
  critical: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  high: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  medium: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  low: "border-border bg-muted/60 text-muted-foreground",
};

const LEARNING_CLASS: Record<LearningStatus, string> = {
  not_started: "border-border bg-muted/50 text-muted-foreground",
  learning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  learned: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
};

export function PriorityBadge({ priority }: { priority: QuestionPriority }) {
  return (
    <Badge variant="outline" className={PRIORITY_CLASS[priority]}>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: QuestionDifficulty }) {
  return <Badge variant="outline">{DIFFICULTY_LABELS[difficulty]}</Badge>;
}

export function LearningStatusBadge({ status }: { status: LearningStatus }) {
  return (
    <Badge variant="outline" className={LEARNING_CLASS[status]}>
      {LEARNING_STATUS_LABELS[status]}
    </Badge>
  );
}
