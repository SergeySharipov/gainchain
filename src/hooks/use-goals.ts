"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  mutationOptions,
  type QueryClient,
} from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export type GoalType = "EXERCISE" | "MEASUREMENT";
export type GoalMetric = "REPS" | "WEIGHT" | "VALUE";

export type Goal = {
  id: string;
  type: GoalType;
  exerciseId: string | null;
  exerciseName: string | null;
  muscleGroup: string | null;
  measurementKey: string | null;
  measurementLabel: string | null;
  metric: GoalMetric;
  targetValue: number;
  startDate: string;
  deadline: string | null;
  createdAt: string;
  currentValue: number | null;
  /** Measurement goals only: the reading the user started from, if any. */
  startValue: number | null;
  /**
   * YYYY-MM-DD of the first result since the start that met the target; null
   * if none has. A goal once reached stays reached, even if a later
   * measurement slips back.
   */
  reachedAt: string | null;
  unit: string | undefined;
};

export type CreateGoalInput = {
  type: GoalType;
  exerciseId?: string;
  measurementKey?: string;
  metric: GoalMetric;
  targetValue: number;
  deadline?: string;
};

export type UpdateGoalInput = {
  id: string;
  exerciseId?: string;
  measurementKey?: string;
  metric?: GoalMetric;
  targetValue?: number;
  deadline?: string | null;
};

export function useGoals() {
  return useQuery<Goal[]>({
    queryKey: queryKeys.goals,
    queryFn: () => apiFetch("/api/goals"),
  });
}

function createGoalMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: (data: CreateGoalInput) =>
      apiFetch("/api/goals", { method: "POST", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save the goal. Check your connection and try again." },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.goals }),
  });
}

export function useCreateGoal() {
  const queryClient = useQueryClient();
  return useMutation(createGoalMutationOptions(queryClient));
}

function updateGoalMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: ({ id, ...data }: UpdateGoalInput) =>
      apiFetch(`/api/goals/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save the goal. Check your connection and try again." },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.goals }),
  });
}

export function useUpdateGoal() {
  const queryClient = useQueryClient();
  return useMutation(updateGoalMutationOptions(queryClient));
}

export function deleteGoalMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: async (id: string) => {
      try {
        // Outlives the page: a goal deleted just before a reload is sent as it closes.
        await apiFetch(`/api/goals/${id}`, { method: "DELETE", keepalive: true });
      } catch (error) {
        // Already gone, which is what was asked for.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    meta: { errorMessage: "Couldn't delete the goal. Check your connection and try again." },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.goals });
      const previous = queryClient.getQueryData<Goal[]>(queryKeys.goals);
      queryClient.setQueryData<Goal[]>(queryKeys.goals, (old) => old?.filter((g) => g.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => {
      queryClient.setQueryData(queryKeys.goals, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.goals }),
  });
}

export function useDeleteGoal() {
  const queryClient = useQueryClient();
  return useMutation(deleteGoalMutationOptions(queryClient));
}
