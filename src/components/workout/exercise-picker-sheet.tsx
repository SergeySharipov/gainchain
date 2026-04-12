"use client";

import { useState, useEffect } from "react";
import { YoutubeThumbnail, extractVideoId } from "./youtube-thumbnail";
import { VideoSheet } from "./video-sheet";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { useExercises } from "@/hooks/use-exercises";
import { MUSCLE_GROUP_CONFIG, ALL_MUSCLE_GROUPS } from "@/lib/muscle-groups";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import type { MuscleGroup } from "@/types";

export function ExercisePickerSheet({
  open,
  onOpenChange,
  onSelect,
  initialFilterGroup,
  excludeExerciseIds,
  title,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (exerciseId: string) => void;
  initialFilterGroup?: MuscleGroup | null;
  excludeExerciseIds?: string[];
  title?: string;
}) {
  const [search, setSearch] = useState("");
  const [filterGroup, setFilterGroup] = useState<MuscleGroup | null>(
    initialFilterGroup ?? null
  );
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoName, setVideoName] = useState("");
  const { data: exercises = [] } = useExercises();

  // Sync filter group when initialFilterGroup changes (e.g. opening for replace)
  useEffect(() => {
    if (open) {
      setFilterGroup(initialFilterGroup ?? null);
    }
  }, [open, initialFilterGroup]);

  const excludeSet = new Set(excludeExerciseIds ?? []);

  const filtered = exercises.filter((ex) => {
    if (excludeSet.has(ex.id)) return false;
    const matchesSearch = ex.name.toLowerCase().includes(search.toLowerCase());
    const matchesGroup = !filterGroup || ex.muscleGroup === filterGroup;
    return matchesSearch && matchesGroup;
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
          className="bg-navy-light border-glass-border rounded-t-2xl h-[80vh]"
        >
          <SheetHeader>
            <SheetTitle className="text-foreground">{title ?? "Add Exercise"}</SheetTitle>
          </SheetHeader>

          <div className="space-y-4 px-4 pb-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search exercises..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-white/[0.05] border-glass-border"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
              <button
                onClick={() => setFilterGroup(null)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all",
                  !filterGroup
                    ? "bg-cyan text-navy"
                    : "text-muted-foreground border border-glass-border",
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
                      setFilterGroup(filterGroup === group ? null : group)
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

            {/* Exercise List */}
            <div className="overflow-y-auto max-h-[50vh] space-y-4">
              {Object.entries(grouped).map(([group, exercises]) => (
                <div key={group}>
                  <h4
                    className={cn(
                      "text-xs font-bold uppercase tracking-wider mb-2",
                      MUSCLE_GROUP_CONFIG[group as MuscleGroup]?.color,
                    )}
                  >
                    {MUSCLE_GROUP_CONFIG[group as MuscleGroup]?.label}
                  </h4>
                  <div className="space-y-1">
                    {exercises.map((ex) => (
                      <button
                        key={ex.id}
                        onClick={() => {
                          onSelect(ex.id);
                          onOpenChange(false);
                          setSearch("");
                          setFilterGroup(null);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/[0.05] transition-colors flex items-center gap-3"
                      >
                        <YoutubeThumbnail
                          thumbnailUrl={ex.thumbnailUrl}
                          alt={ex.name}
                          containerClassName="w-12 h-10 rounded-lg bg-white/[0.05] flex items-center justify-center text-lg overflow-hidden"
                          className="w-full h-full object-cover scale-[1.35]"
                          ringClassName={
                            MUSCLE_GROUP_CONFIG[ex.muscleGroup as MuscleGroup]
                              ?.ringColor
                          }
                          onImageClick={
                            extractVideoId(ex.thumbnailUrl)
                              ? () => {
                                  setVideoId(extractVideoId(ex.thumbnailUrl));
                                  setVideoName(ex.name);
                                }
                              : undefined
                          }
                        />
                        <span className="text-sm">{ex.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
