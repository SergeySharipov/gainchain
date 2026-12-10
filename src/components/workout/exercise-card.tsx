"use client";

import { useRef, useState } from "react";
import {
  Trash2,
  MoreVertical,
  BarChart2,
  ArrowLeftRight,
  GripVertical,
  CheckCheck,
  StickyNote,
} from "lucide-react";
import { SetChip, AddSetChip } from "./set-chip";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { ExerciseLogWithDetails, ExerciseSet } from "@/types";
import { YoutubeThumbnail, extractVideoId } from "./youtube-thumbnail";
import { VideoSheet } from "./video-sheet";
import { ExerciseStatsSheet } from "./exercise-stats-sheet";
import { usePreviousSets, useUpdateExerciseNotes } from "@/hooks/use-workout-session";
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

function calcStats(sets: ExerciseSet[]) {
  const count = sets.length;
  const reps = sets.reduce((s, x) => s + (x.reps ?? 0), 0);
  const volume = sets.reduce((s, x) => s + (x.reps ?? 0) * (x.weight ?? 0), 0);
  return { count, reps, volume };
}

function StatDiff({
  current,
  previous,
}: {
  current: number;
  previous?: number;
}) {
  if (previous == null) return null;
  const diff = current - previous;
  if (diff === 0) return null;
  return (
    <span
      className={cn(
        "ml-1 text-xs",
        diff > 0 ? "text-green-400" : "text-red-400",
      )}
    >
      {diff > 0 ? `+${diff}` : diff}
    </span>
  );
}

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
  onReplace: () => void;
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
  const { viewDate, session } = useWorkout();
  const updateNotes = useUpdateExerciseNotes(session?.id);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const startNote = () => {
    setNoteDraft(exerciseLog.notes ?? "");
    setEditingNote(true);
    // Delay focus so the dropdown menu's focus-restore doesn't blur (and close) the field
    setTimeout(() => noteRef.current?.focus(), 100);
  };
  const saveNote = () => {
    setEditingNote(false);
    if (noteDraft.trim() === (exerciseLog.notes ?? "").trim()) return;
    updateNotes.mutate({ exerciseLogId: exerciseLog.id, notes: noteDraft });
  };
  const { data: previous } = usePreviousSets(exercise.id, viewDate ?? localDateString());

  const curr = calcStats(sets);
  const prev = previous ? calcStats(previous.sets) : undefined;

  return (
    <>
      <div
        ref={sortableProps?.setNodeRef}
        style={sortableProps?.style}
        className={cn(
          "glass rounded-xl p-2 space-y-1.5 transition-all",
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
                    className="block w-full cursor-pointer text-left rounded-sm focus-visible:outline-2 focus-visible:outline-cyan"
                  >
                    {exercise.name}
                  </button>
                ) : (
                  exercise.name
                )}
              </h3>
              {exercise.notes && (
                <p className="text-xs text-amber-400 mt-0.5">⚠ {exercise.notes}</p>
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
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setStatsOpen(true)}>
                <BarChart2 className="h-4 w-4 mr-2" />
                Stats
              </DropdownMenuItem>
              <DropdownMenuItem onClick={startNote}>
                <StickyNote className="h-4 w-4 mr-2" />
                {exerciseLog.notes ? "Edit Note" : "Add Note"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onCompleteAllSets}>
                <CheckCheck className="h-4 w-4 mr-2" />
                Complete All Sets
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onReplace}>
                <ArrowLeftRight className="h-4 w-4 mr-2" />
                Replace
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={onDelete}
                className="text-red-400 focus:text-red-400 focus:bg-red-400/10"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-baseline justify-between gap-2 px-1 text-xs text-muted-foreground tabular-nums">
          <div className="flex items-baseline gap-3 flex-wrap">
            <span>
              <span className="font-mono text-sm font-semibold text-white">
                {curr.count}
              </span>{" "}
              sets
              <StatDiff current={curr.count} previous={prev?.count} />
            </span>
            <span>
              <span className="font-mono text-sm font-semibold text-white">
                {curr.reps}
              </span>{" "}
              reps
              <StatDiff current={curr.reps} previous={prev?.reps} />
            </span>
            <span>
              <span className="font-mono text-sm font-semibold text-white">
                {Math.round(curr.volume).toLocaleString()}
              </span>{" "}
              lb
              <StatDiff
                current={Math.round(curr.volume)}
                previous={prev ? Math.round(prev.volume) : undefined}
              />
            </span>
          </div>
          {previous && (
            <span className="text-[11px] text-muted-foreground/70 whitespace-nowrap">
              {formatDateOnly(previous.date, { month: "short", day: "numeric" })}
              {" · "}
              {previous.daysAgo === 0
                ? "today"
                : previous.daysAgo === 1
                ? "yesterday"
                : `${previous.daysAgo}d ago`}
            </span>
          )}
        </div>

        {editingNote ? (
          <textarea
            ref={noteRef}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onBlur={saveNote}
            maxLength={1000}
            rows={2}
            placeholder="Note for today (e.g. seat setting, how it felt)"
            aria-label={`${exercise.name} note`}
            className="w-full rounded-md bg-white/[0.05] px-2 py-1.5 text-base sm:text-xs outline-none focus-visible:ring-1 focus-visible:ring-cyan resize-none"
          />
        ) : (
          exerciseLog.notes && (
            <button
              type="button"
              onClick={startNote}
              className="flex w-full items-start gap-1.5 px-1 text-left text-xs text-muted-foreground whitespace-pre-wrap"
            >
              <StickyNote className="h-3 w-3 mt-0.5 flex-shrink-0" />
              <span>{exerciseLog.notes}</span>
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
