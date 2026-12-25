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
    queryKey: queryKeys.measurements,
    queryFn: () => apiFetch("/api/measurements"),
  });
}

export function useMeasurementCategories() {
  return useQuery<MeasurementCategory[]>({
    queryKey: queryKeys.measurementCategories,
    queryFn: () => apiFetch("/api/measurements/categories"),
  });
}

/**
 * A measurement goal's progress is the latest entry, so entries changing moves
 * it too, and the latest weight places the user in a strength comparison.
 */
function refreshMeasurements(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: queryKeys.goals });
  queryClient.invalidateQueries({ queryKey: queryKeys.strengthComparisons });
  return queryClient.invalidateQueries({ queryKey: queryKeys.measurements });
}

/**
 * Changes to entries are sent one at a time, in order. A day has one entry, so
 * a save sent alongside a delete for that day could be refused, or be deleted
 * itself when the delete lands last.
 */
const ENTRY_SCOPE = { id: "measurement-entries" };

export function createMeasurementMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    scope: ENTRY_SCOPE,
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

export function updateMeasurementMutationOptions(queryClient: QueryClient) {
  return mutationOptions({
    scope: ENTRY_SCOPE,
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
    scope: ENTRY_SCOPE,
    mutationFn: async (id: string) => {
      try {
        // Outlives the page: an entry deleted just before a reload is sent as it closes.
        await apiFetch(`/api/measurements/${id}`, { method: "DELETE", keepalive: true });
      } catch (error) {
        // Already gone, which is what was asked for.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    meta: { errorMessage: "Couldn't delete the entry. Check your connection and try again." },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.measurements });
      const previous = queryClient.getQueryData<MeasurementsData>(queryKeys.measurements);
      queryClient.setQueryData<MeasurementsData>(queryKeys.measurements, (old) =>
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
      queryClient.setQueryData(queryKeys.measurements, context?.previous);
    },
    // Not awaited: a save waiting for this delete shouldn't wait for the refetch too.
    onSettled: () => {
      refreshMeasurements(queryClient);
    },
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.measurementCategories }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.measurementCategories }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.measurementCategories }),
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
        queryClient.invalidateQueries({ queryKey: queryKeys.measurementCategories }),
        queryClient.invalidateQueries({ queryKey: queryKeys.measurements }),
        // The server deletes the category's goals with it.
        queryClient.invalidateQueries({ queryKey: queryKeys.goals }),
        queryClient.invalidateQueries({ queryKey: queryKeys.strengthComparisons }),
      ]),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation(deleteCategoryMutationOptions(queryClient));
}
