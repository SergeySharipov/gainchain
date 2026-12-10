"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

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
    queryKey: ["goals"],
    queryFn: () => apiFetch("/api/goals"),
  });
}

export function useCreateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateGoalInput) =>
      apiFetch("/api/goals", { method: "POST", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save the goal. Check your connection and try again." },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
  });
}

export function useUpdateGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: UpdateGoalInput) =>
      apiFetch(`/api/goals/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save the goal. Check your connection and try again." },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
  });
}

export function useDeleteGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/goals/${id}`, { method: "DELETE" }),
    meta: { errorMessage: "Couldn't delete the goal. Check your connection and try again." },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["goals"] });
      const previous = queryClient.getQueryData<Goal[]>(["goals"]);
      queryClient.setQueryData<Goal[]>(["goals"], (old) => old?.filter((g) => g.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => {
      queryClient.setQueryData(["goals"], context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
  });
}
