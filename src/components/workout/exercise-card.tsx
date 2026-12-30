"use client";

import { useId, useRef, useState } from "react";
import {
  Trash2,
  MoreVertical,
  BarChart2,
  ArrowLeftRight,
  GripVertical,
  CheckCheck,
  StickyNote,
  Target,
  Trophy,
} from "lucide-react";
import { SetChip, AddSetChip } from "./set-chip";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { ExerciseLogWithDetails, ExerciseSet } from "@/types";
import { YoutubeThumbnail, extractVideoId } from "./youtube-thumbnail";
import { VideoSheet } from "./video-sheet";
import { ExerciseStatsSheet } from "./exercise-stats-sheet";
import { useExerciseSetting, useSaveExerciseNote } from "@/hooks/use-exercises";
import { usePreviousSets } from "@/hooks/use-workout-session";
import { useGoals } from "@/hooks/use-goals";
import { exerciseGoalLine, withUnit } from "@/lib/goal-progress";
import { useWorkout } from "@/context/workout-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { formatDateOnly, localDateString } from "@/lib/date";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";

export function ExerciseCard({
  exerciseLog,
  onAddPlannedSet,
  onCompleteSet,
  onCompleteAllSets,
  onDelete,
  onReplace,
  isSelected,
  onSelect,
  sortableProps,
}: {
  exerciseLog: ExerciseLogWithDetails;
  onAddPlannedSet: () => void;
  onCompleteSet: (set: ExerciseSet) => void;
  onCompleteAllSets: () => void;
  onDelete: () => void;
  onReplace: (keepSets: boolean) => void;
  isSelected?: boolean;
  onSelect?: () => void;
  sortableProps?: {
    setNodeRef: (node: HTMLElement | null) => void;
    style: React.CSSProperties;
    listeners: SyntheticListenerMap | undefined;
    attributes: React.HTMLAttributes<HTMLElement>;
    isDragging: boolean;
  };
}) {
  const { exercise, sets } = exerciseLog;
  const config = MUSCLE_GROUP_CONFIG[exercise.muscleGroup];
  const [videoOpen, setVideoOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const videoId = extractVideoId(exercise.thumbnailUrl);
  const { viewDate } = useWorkout();
  const { data: setting } = useExerciseSetting(exercise.id);
  const saveExerciseNote = useSaveExerciseNote(exercise.id);
  const note = setting?.note ?? "";
  const noteHintId = useId();
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const startNote = () => {
    setNoteDraft(note);
    setEditingNote(true);
    // Delay focus so the dropdown menu's focus-restore doesn't blur (and close) the field
    setTimeout(() => noteRef.current?.focus(), 100);
  };
  const saveNote = () => {
    setEditingNote(false);
    if (noteDraft.trim() === note) return;
    saveExerciseNote.mutate(noteDraft);
  };
  const date = viewDate ?? localDateString();
  const { data: previous } = usePreviousSets(exercise.id, date);
  const { data: goals } = useGoals();
  // Goals shown here as unfinished: reaching one of them earns "Goal reached".
  const [chasing, setChasing] = useState<string[]>([]);
  const goalLine = goals ? exerciseGoalLine(goals, exercise.id, sets, date, chasing) : null;
  if (goalLine && !goalLine.reached && !chasing.includes(goalLine.goal.id)) {
    setChasing([...chasing, goalLine.goal.id]);
  }

  return (
    <>
      <div
        ref={sortableProps?.setNodeRef}
        style={sortableProps?.style}
        className={cn(
          "bg-card rounded-xl p-2 space-y-1.5 transition-all",
          isSelected ? `ring-2 ${config.ringColor}` : "ring-1 ring-transparent",
          sortableProps?.isDragging && "opacity-50 z-50",
        )}
        {...sortableProps?.attributes}
      >
        <div className="flex gap-3">
          <div className="flex items-center gap-3 w-full">
            {sortableProps && (
              <button
                type="button"
                className="touch-none cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground flex-shrink-0 pl-1"
                aria-label="Drag to reorder"
                {...sortableProps.listeners}
              >
                <GripVertical className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => videoId && setVideoOpen(true)}
              className={videoId ? "cursor-pointer" : "cursor-default"}
              aria-label={videoId ? `Watch ${exercise.name} video` : undefined}
            >
              <YoutubeThumbnail
                thumbnailUrl={exercise.thumbnailUrl}
                alt={exercise.name}
                containerClassName="m-1 w-12 h-10 rounded-lg bg-white/[0.05] flex items-center justify-center text-lg overflow-hidden"
                className="w-full h-full object-cover scale-[1.35]"
                ringClassName={config.ringColor}
              />
            </button>
            <div className="w-full min-w-0">
              <h3 className="font-semibold text-sm leading-tight">
                {onSelect ? (
                  <button
                    type="button"
                    onClick={onSelect}
                    aria-pressed={isSelected}
                    className="block w-full cursor-pointer text-left rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {exercise.name}
                  </button>
                ) : (
                  exercise.name
                )}
              </h3>
              {exercise.notes && (
                <p className="text-xs text-muted-foreground mt-0.5">⚠ {exercise.notes}</p>
              )}
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`${exercise.name} options`}
              className="inline-flex items-center justify-center h-8 min-w-8 rounded-md text-muted-foreground hover:bg-white/[0.05]"
            >
              <MoreVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
              <DropdownMenuItem onClick={() => setStatsOpen(true)} className="whitespace-nowrap">
                <BarChart2 className="h-4 w-4 mr-2" />
                Stats
              </DropdownMenuItem>
              {/* Until the saved note is known, editing would start blank and overwrite it. */}
              <DropdownMenuItem onClick={startNote} disabled={!setting} className="whitespace-nowrap">
                <StickyNote className="h-4 w-4 mr-2" />
                {note ? "Edit Note" : "Add Note"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onCompleteAllSets} className="whitespace-nowrap">
                <CheckCheck className="h-4 w-4 mr-2" />
                Complete All Sets
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onReplace(true)} className="whitespace-nowrap">
                <ArrowLeftRight className="h-4 w-4 mr-2" />
                Replace, keep sets
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onReplace(false)} className="whitespace-nowrap">
                <ArrowLeftRight className="h-4 w-4 mr-2" />
                Replace
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={onDelete}
                className="whitespace-nowrap text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Each set chip shows its change vs the same set last time. */}
        {previous && (
          <div className="px-1 text-[11px] text-muted-foreground/70">
            Last:{" "}
            {formatDateOnly(previous.date, { month: "short", day: "numeric" })}
            {" · "}
            {previous.daysAgo === 0
              ? "today"
              : previous.daysAgo === 1
              ? "yesterday"
              : `${previous.daysAgo}d ago`}
          </div>
        )}
        {goalLine && (
          <div
            className={cn(
              "flex items-center gap-1 px-1 text-[11px]",
              goalLine.reached ? "text-success" : "text-muted-foreground/70",
            )}
          >
            {goalLine.reached ? (
              <Trophy className="h-3 w-3 flex-shrink-0" aria-hidden />
            ) : (
              <Target className="h-3 w-3 flex-shrink-0" aria-hidden />
            )}
            <span>
              {goalLine.reached ? "Goal reached" : "Goal"}:{" "}
              {withUnit(goalLine.goal.targetValue, goalLine.goal)}
              {/* Floor, so it never reads 100% short of the target. */}
              {!goalLine.reached && goalLine.pct > 0 && ` · ${Math.floor(goalLine.pct)}% there`}
            </span>
          </div>
        )}
        {editingNote ? (
          <div>
            <textarea
              ref={noteRef}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={saveNote}
              maxLength={1000}
              rows={2}
              placeholder="e.g. machine name, seat setting, tips"
              aria-label={`${exercise.name} note`}
              aria-describedby={noteHintId}
              className="block w-full rounded-md bg-white/[0.05] px-2 py-1.5 text-base sm:text-xs outline-none focus-visible:ring-1 focus-visible:ring-primary resize-none"
            />
            <p id={noteHintId} className="mt-1 px-1 text-xs text-muted-foreground">
              Shows every day you do this exercise, not just today.
            </p>
          </div>
        ) : (
          note && (
            <button
              type="button"
              onClick={startNote}
              className="flex w-full items-start gap-1.5 px-1 text-left text-xs text-muted-foreground whitespace-pre-wrap"
            >
              <StickyNote className="h-3 w-3 mt-0.5 flex-shrink-0" />
              <span>{note}</span>
            </button>
          )
        )}

        <div className="flex flex-wrap gap-2">
          {sets.map((set, i) => (
            <SetChip
              key={set.id}
              set={set}
              previousSet={previous?.sets[i]}
              isTimeBased={exercise.isTimeBased}
              onClick={() => onCompleteSet(set)}
            />
          ))}
          <AddSetChip onClick={onAddPlannedSet} />
        </div>
      </div>

      <VideoSheet
        videoId={videoId}
        title={exercise.name}
        open={videoOpen}
        onOpenChange={setVideoOpen}
      />
      <ExerciseStatsSheet
        exerciseId={exercise.id}
        exerciseName={exercise.name}
        open={statsOpen}
        onOpenChange={setStatsOpen}
      />
    </>
  );
}
