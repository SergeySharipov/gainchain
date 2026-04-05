"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { Exercise, MuscleGroup } from "@/types";

export function useExercises(muscleGroup?: MuscleGroup) {
  return useQuery<Exercise[]>({
    queryKey: ["exercises", muscleGroup],
    queryFn: () =>
      apiFetch(
        `/api/exercises${muscleGroup ? `?muscleGroup=${muscleGroup}` : ""}`
      ),
    staleTime: 60 * 60 * 1000, // 1 hour — exercises rarely change
  });
}
