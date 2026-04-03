"use client";

import { useState } from "react";
import { Trash2, MoreVertical } from "lucide-react";
import { SetChip, AddSetChip } from "./set-chip";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { ExerciseLogWithDetails, ExerciseSet } from "@/types";
import { YoutubeThumbnail } from "./youtube-thumbnail";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

function extractVideoId(thumbnailUrl: string | null | undefined): string | null {
  if (!thumbnailUrl) return null;
  const match = thumbnailUrl.match(/\/vi\/([^/]+)\//);
  return match ? match[1] : null;
}

export function ExerciseCard({
  exerciseLog,
  onAddPlannedSet,
  onCompleteSet,
  onDelete,
}: {
  exerciseLog: ExerciseLogWithDetails;
  onAddPlannedSet: () => void;
  onCompleteSet: (set: ExerciseSet) => void;
  onDelete: () => void;
}) {
  const { exercise, sets } = exerciseLog;
  const config = MUSCLE_GROUP_CONFIG[exercise.muscleGroup];
  const [videoOpen, setVideoOpen] = useState(false);
  const videoId = extractVideoId(exercise.thumbnailUrl);

  return (
    <>
    <div className="glass rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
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
          <div>
            <h3 className="font-semibold text-sm">{exercise.name}</h3>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex items-center justify-center h-8 w-8 rounded-md text-muted-foreground hover:bg-white/[0.05]">
            <MoreVertical className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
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

      <div className="flex flex-wrap gap-2">
        {sets
          .filter((s) => s.completed)
          .map((set) => (
            <SetChip
              key={set.id}
              set={set}
              onClick={() => onCompleteSet(set)}
            />
          ))}
        <AddSetChip onClick={onAddPlannedSet} />
      </div>
    </div>

    {videoId && (
      <Sheet open={videoOpen} onOpenChange={setVideoOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-safe">
          <SheetHeader>
            <SheetTitle>{exercise.name}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">
            <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
              <iframe
                src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
                title={exercise.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full rounded-xl"
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    )}
    </>
  );
}
