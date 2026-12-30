"use client";

import { useState } from "react";
import { YoutubeThumbnail, extractVideoId } from "./youtube-thumbnail";
import { VideoSheet } from "./video-sheet";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useExercises } from "@/hooks/use-exercises";
import { MUSCLE_GROUP_CONFIG, ALL_MUSCLE_GROUPS } from "@/lib/muscle-groups";
import {
  groupOfPart,
  MUSCLE_PART_CONFIG,
  partsOfExercise,
  partsOfGroup,
  type MusclePart,
} from "@/lib/muscle-parts";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import type { MuscleGroup } from "@/types";

type BodyProps = {
  onSelect: (exerciseId: string) => void;
  onOpenChange: (open: boolean) => void;
  initialFilterGroup?: MuscleGroup | null;
  /** Opens on the exercises that train this part of a group. */
  initialFilterPart?: MusclePart | null;
  excludeExerciseIds?: string[];
  onVideoOpen: (videoId: string, name: string) => void;
};

function ExercisePickerBody({
  onSelect,
  onOpenChange,
  initialFilterGroup,
  initialFilterPart,
  excludeExerciseIds,
  onVideoOpen,
}: BodyProps) {
  const [search, setSearch] = useState("");
  const [filterGroup, setFilterGroup] = useState<MuscleGroup | null>(
    initialFilterPart ? groupOfPart(initialFilterPart) : (initialFilterGroup ?? null),
  );
  const [filterPart, setFilterPart] = useState<MusclePart | null>(initialFilterPart ?? null);
  const filterParts = filterGroup ? partsOfGroup(filterGroup) : [];

  // A part belongs to one group, so changing the group drops it.
  function selectGroup(group: MuscleGroup | null) {
    setFilterGroup(group);
    setFilterPart(null);
  }
  const { data: exercises = [], isPending, isLoadingError } = useExercises();

  const excludeSet = new Set(excludeExerciseIds ?? []);

  const filtered = exercises.filter((ex) => {
    if (excludeSet.has(ex.id)) return false;
    const matchesSearch = ex.name.toLowerCase().includes(search.toLowerCase());
    // Exercises of other groups can train the part too, such as deadlifts for hamstrings.
    const matchesFilter = filterPart
      ? partsOfExercise(ex).includes(filterPart)
      : !filterGroup || ex.muscleGroup === filterGroup;
    return matchesSearch && matchesFilter;
  });

  const grouped = filtered.reduce(
    (acc, ex) => {
      const group = ex.muscleGroup;
      if (!acc[group]) acc[group] = [];
      acc[group].push(ex);
      return acc;
    },
    {} as Record<string, typeof filtered>,
  );

  return (
    <div className="space-y-4 px-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search exercises..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 bg-white/[0.05] border-border"
        />
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        <button
          onClick={() => selectGroup(null)}
          className={cn(
            "px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all",
            !filterGroup
              ? "bg-foreground text-background"
              : "text-foreground border border-border",
          )}
        >
          All
        </button>
        {ALL_MUSCLE_GROUPS.map((group) => {
          const config = MUSCLE_GROUP_CONFIG[group];
          return (
            <button
              key={group}
              onClick={() =>
                selectGroup(filterGroup === group ? null : group)
              }
              className={cn(
                "px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all",
                filterGroup === group
                  ? `${config.bgColor} text-white`
                  : `${config.color} border border-current opacity-70`,
              )}
            >
              {config.label}
            </button>
          );
        })}
      </div>

      {filterGroup && filterParts.length > 0 && (
        <div
          role="group"
          aria-label={`Part of ${MUSCLE_GROUP_CONFIG[filterGroup].label.toLowerCase()}`}
          className="flex gap-2 overflow-x-auto scrollbar-hide"
        >
          {filterParts.map((part) => (
            <button
              key={part}
              type="button"
              aria-pressed={filterPart === part}
              onClick={() => setFilterPart(filterPart === part ? null : part)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all",
                filterPart === part
                  ? "bg-foreground text-background"
                  : "text-foreground border border-border",
              )}
            >
              {MUSCLE_PART_CONFIG[part].label}
            </button>
          ))}
        </div>
      )}

      {/* Exercise List */}
      <div className="overflow-y-auto max-h-[50vh] space-y-4 py-1">
        {isPending && (
          <div role="status" aria-label="Loading exercises" className="space-y-1">
            <Skeleton className="mb-2 h-4 w-16" />
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex h-12 items-center gap-3 px-3">
                <Skeleton className="h-10 w-12 rounded-lg" />
                <Skeleton className="h-4 w-44" />
              </div>
            ))}
          </div>
        )}
        {isLoadingError && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Couldn&apos;t load the exercises. Check your connection and try again.
          </p>
        )}
        {!isPending && !isLoadingError && filtered.length === 0 && (
          <div className="py-8 text-center text-sm text-muted-foreground">
            <p>No exercises found</p>
            {filterGroup && (
              <button
                type="button"
                onClick={() => selectGroup(null)}
                className="mt-2 font-semibold text-primary"
              >
                Look in all muscle groups
              </button>
            )}
          </div>
        )}
        {Object.entries(grouped).map(([group, exercises]) => (
          <div key={group}>
            <h4
              className={cn(
                "text-xs font-bold mb-2",
                MUSCLE_GROUP_CONFIG[group as MuscleGroup]?.color,
              )}
            >
              {MUSCLE_GROUP_CONFIG[group as MuscleGroup]?.label}
            </h4>
            <div className="space-y-1">
              {exercises.map((ex) => {
                const videoId = extractVideoId(ex.thumbnailUrl);
                const thumbnail = (
                  <YoutubeThumbnail
                    thumbnailUrl={ex.thumbnailUrl}
                    alt={ex.name}
                    containerClassName="w-12 h-10 rounded-lg bg-white/[0.05] flex items-center justify-center text-lg overflow-hidden"
                    className="w-full h-full object-cover scale-[1.35]"
                    ringClassName={
                      MUSCLE_GROUP_CONFIG[ex.muscleGroup as MuscleGroup]
                        ?.ringColor
                    }
                  />
                );
                // Two sibling buttons, since a button can't hold another: the
                // thumbnail opens the video, the rest of the row picks the exercise.
                return (
                  <div
                    key={ex.id}
                    className="px-3 rounded-lg hover:bg-white/[0.05] transition-colors flex items-center gap-3"
                  >
                    {videoId && (
                      <button
                        type="button"
                        onClick={() => onVideoOpen(videoId, ex.name)}
                        aria-label={`Watch ${ex.name} video`}
                        className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        {thumbnail}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(ex.id);
                        onOpenChange(false);
                        setSearch("");
                        selectGroup(null);
                      }}
                      className="flex-1 min-w-0 min-h-11 py-1 text-left flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {!videoId && thumbnail}
                      <span className="text-sm leading-tight">{ex.name}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExercisePickerSheet({
  open,
  onOpenChange,
  onSelect,
  initialFilterGroup,
  initialFilterPart,
  excludeExerciseIds,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (exerciseId: string) => void;
  initialFilterGroup?: MuscleGroup | null;
  /** Opens on the exercises that train this part of a group. */
  initialFilterPart?: MusclePart | null;
  excludeExerciseIds?: string[];
  title?: string;
}) {
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoName, setVideoName] = useState("");

  return (
    <>
      <VideoSheet
        videoId={videoId}
        title={videoName}
        open={!!videoId}
        onOpenChange={(o) => !o && setVideoId(null)}
      />
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          initialFocus={false}
          className="h-[80vh]"
        >
          <SheetHeader>
            <SheetTitle className="text-foreground">{title ?? "Add Exercise"}</SheetTitle>
          </SheetHeader>

          <ExercisePickerBody
            onSelect={onSelect}
            onOpenChange={onOpenChange}
            initialFilterGroup={initialFilterGroup}
            initialFilterPart={initialFilterPart}
            excludeExerciseIds={excludeExerciseIds}
            onVideoOpen={(id, name) => {
              setVideoId(id);
              setVideoName(name);
            }}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
