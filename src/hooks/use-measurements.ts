"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  mutationOptions,
  type QueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { LengthUnit, WeightUnit } from "@/lib/measurement-presets";

export type MeasurementPoint = {
  id: string;
  date: string;
  value: number;
  unit: string;
};

export type MeasurementsData = Record<string, MeasurementPoint[]>;

export type GainDirection = "good" | "bad" | "neutral";

export type MeasurementCategory = {
  id: string;
  key: string;
  label: string;
  unit: string;
  sortOrder: number;
  gainDirection: GainDirection;
};

export function useMeasurements() {
  return useQuery<MeasurementsData>({
    queryKey: ["measurements"],
    queryFn: () => apiFetch("/api/measurements"),
  });
}

export function useMeasurementCategories() {
  return useQuery<MeasurementCategory[]>({
    queryKey: ["measurement-categories"],
    queryFn: () => apiFetch("/api/measurements/categories"),
  });
}

/**
 * A measurement goal's progress is the latest entry, so entries changing moves
 * it too, and the latest weight places the user in a strength comparison.
 */
function refreshMeasurements(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ["goals"] });
  queryClient.invalidateQueries({ queryKey: ["analytics", "strength-comparison"] });
  return queryClient.invalidateQueries({ queryKey: ["measurements"] });
}

function createMeasurementMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: (data: { type: string; value: number; unit: string; date: string }) =>
      apiFetch("/api/measurements", { method: "POST", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save the entry. Check your connection and try again." },
    onSuccess: () => refreshMeasurements(queryClient),
  });
}

export function useCreateMeasurement() {
  const queryClient = useQueryClient();
  return useMutation(createMeasurementMutationOptions(queryClient));
}

function updateMeasurementMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: ({ id, value, date }: { id: string; value?: number; date?: string }) =>
      apiFetch(`/api/measurements/${id}`, { method: "PUT", body: JSON.stringify({ value, date }) }),
    meta: { errorMessage: "Couldn't save the entry. Check your connection and try again." },
    onSuccess: () => refreshMeasurements(queryClient),
  });
}

export function useUpdateMeasurement() {
  const queryClient = useQueryClient();
  return useMutation(updateMeasurementMutationOptions(queryClient));
}

export function deleteMeasurementMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: (id: string) =>
      apiFetch(`/api/measurements/${id}`, { method: "DELETE" }),
    meta: { errorMessage: "Couldn't delete the entry. Check your connection and try again." },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["measurements"] });
      const previous = queryClient.getQueryData<MeasurementsData>(["measurements"]);
      queryClient.setQueryData<MeasurementsData>(["measurements"], (old) =>
        old
          ? Object.fromEntries(
              Object.entries(old).map(([key, points]) => [
                key,
                points.filter((p) => p.id !== id),
              ]),
            )
          : old,
      );
      return { previous };
    },
    onError: (_error, _id, context) => {
      queryClient.setQueryData(["measurements"], context?.previous);
    },
    onSettled: () => refreshMeasurements(queryClient),
  });
}

export function useDeleteMeasurement() {
  const queryClient = useQueryClient();
  return useMutation(deleteMeasurementMutationOptions(queryClient));
}

function setUpCategoriesMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: (data: { keys: string[]; weightUnit: WeightUnit; lengthUnit: LengthUnit }) =>
      apiFetch("/api/measurements/categories/setup", { method: "POST", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save your measurements. Check your connection and try again." },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["measurement-categories"] }),
  });
}

/** Creates the ready-made categories a new user picked. */
export function useSetUpCategories() {
  const queryClient = useQueryClient();
  return useMutation(setUpCategoriesMutationOptions(queryClient));
}

function createCategoryMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: (data: { key: string; label: string; unit: string; gainDirection?: GainDirection }) =>
      apiFetch("/api/measurements/categories", { method: "POST", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save the category. Check your connection and try again." },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["measurement-categories"] }),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation(createCategoryMutationOptions(queryClient));
}

function updateCategoryMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: ({ id, ...data }: { id: string; label?: string; unit?: string; gainDirection?: GainDirection }) =>
      apiFetch(`/api/measurements/categories/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    meta: { errorMessage: "Couldn't save the category. Check your connection and try again." },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["measurement-categories"] }),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation(updateCategoryMutationOptions(queryClient));
}

function deleteCategoryMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    mutationFn: (id: string) =>
      apiFetch(`/api/measurements/categories/${id}`, { method: "DELETE" }),
    meta: { errorMessage: "Couldn't delete the category. Check your connection and try again." },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["measurement-categories"] }),
        queryClient.invalidateQueries({ queryKey: ["measurements"] }),
        // The server deletes the category's goals with it.
        queryClient.invalidateQueries({ queryKey: ["goals"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics", "strength-comparison"] }),
      ]),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation(deleteCategoryMutationOptions(queryClient));
}
