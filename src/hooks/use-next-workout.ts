"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import type { PastWorkout } from "@/lib/next-workout";

/** The past workout to suggest for `before`: the one whose muscle groups are most overdue. */
export function useNextWorkout(before: string) {
  return useQuery<PastWorkout | null>({
    queryKey: queryKeys.nextWorkout(before),
    queryFn: () => apiFetch(`/api/workout-sessions/next?before=${before}`),
  });
}
