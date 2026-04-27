"use client";

import { useState } from "react";
import {
  Trash2,
  MoreVertical,
  BarChart2,
  ArrowLeftRight,
  GripVertical,
  CheckCheck,
} from "lucide-react";
import { SetChip, AddSetChip } from "./set-chip";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { ExerciseLogWithDetails, ExerciseSet } from "@/types";
import { YoutubeThumbnail, extractVideoId } from "./youtube-thumbnail";
import { VideoSheet } from "./video-sheet";
import { ExerciseStatsSheet } from "./exercise-stats-sheet";
import { usePreviousSets } from "@/hooks/use-workout-session";
import { useWorkout } from "@/context/workout-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { formatDateOnly } from "@/lib/date";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";

function formatDate(dateStr: string): string {
  return formatDateOnly(dateStr, { month: "short", day: "numeric" });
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
  const { viewDate } = useWorkout();
  const { data: previous } = usePreviousSets(exercise.id, viewDate);

  return (
    <>
      <div
        ref={sortableProps?.setNodeRef}
        style={sortableProps?.style}
        className={cn(
          "glass rounded-xl p-2 space-y-2 transition-all",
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
            <div
              className={cn("w-full", onSelect ? "cursor-pointer" : undefined)}
              onClick={onSelect}
            >
              <h3 className="font-semibold text-sm leading-tight">
                {exercise.name}
              </h3>
              {previous ? (
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Last : {formatDate(previous.date)} (
                  {previous.daysAgo === 1
                    ? "yesterday"
                    : `${previous.daysAgo}d ago`}
                  )
                </p>
              ) : null}
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center justify-center h-8 min-w-8 rounded-md text-muted-foreground hover:bg-white/[0.05]">
              <MoreVertical className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setStatsOpen(true)}>
                <BarChart2 className="h-4 w-4 mr-2" />
                Stats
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

        {previous && previous.sets.length > 0 && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide opacity-35 pointer-events-none select-none">
            {previous.sets.map((set) => (
              <SetChip
                key={set.id}
                set={set}
                isTimeBased={exercise.isTimeBased}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {sets.map((set) => (
            <SetChip
              key={set.id}
              set={set}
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
