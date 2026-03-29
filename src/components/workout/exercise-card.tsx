"use client";

import { Trash2, MoreVertical } from "lucide-react";
import Image from "next/image";
import { SetChip, AddSetChip } from "./set-chip";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import type { ExerciseLogWithDetails, ExerciseSet } from "@/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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

  return (
    <div className="glass rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-10 rounded-lg bg-white/[0.05] flex items-center justify-center text-lg overflow-hidden">
            {exercise.thumbnailUrl ? (
              <Image
                src={exercise.thumbnailUrl}
                alt={exercise.name}
                width={48}
                height={40}
                className="w-full h-full object-cover scale-[1.35]"
              />
            ) : (
              "🏋️"
            )}
          </div>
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

      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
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
  );
}
