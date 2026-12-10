"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { MuscleGroup } from "@/types";

export type LastWorkout = {
  date: string;
  exercises: { id: string; name: string; muscleGroup: MuscleGroup }[];
} | null;

/** The latest workout with a completed set before `before`. */
export function useLastWorkout(before: string) {
  return useQuery<LastWorkout>({
    queryKey: ["last-workout", before],
    queryFn: () => apiFetch(`/api/workout-sessions/last?before=${before}`),
  });
}
