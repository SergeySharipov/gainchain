"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  mutationOptions,
  type QueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export type UserProfile = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  dateOfBirth: string | null;
  heightCm: number | null;
  sex: "MALE" | "FEMALE" | null;
  /** What the user is training for, in their own words. */
  focus: string | null;
  settings: { weeklyTarget?: number };
  createdAt: string;
};

export function useProfile() {
  return useQuery<UserProfile>({
    queryKey: queryKeys.profile,
    queryFn: () => apiFetch<UserProfile>("/api/profile"),
  });
}

export function updateProfileMutationOptions(
  queryClient: QueryClient,
  { silentError = false } = {},
) {
  return mutationOptions({
    // One save at a time, in order, so an earlier one can't land last and win.
    scope: { id: "profile" },
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    meta: {
      errorMessage: "Couldn't save your profile. Check your connection and try again.",
      silentError,
    },
    // Optimistic so settings like the weekly goal change on tap.
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.profile });
      const previous = queryClient.getQueryData<UserProfile>(queryKeys.profile);
      queryClient.setQueryData<UserProfile>(queryKeys.profile, (old) =>
        old ? { ...old, ...(data as Partial<UserProfile>) } : old,
      );
      return { previous };
    },
    onError: (_error, _data, context) => {
      queryClient.setQueryData(queryKeys.profile, context?.previous);
    },
    onSuccess: (updated, data) => {
      queryClient.setQueryData<UserProfile>(queryKeys.profile, (old) =>
        old ? { ...old, ...(updated as Partial<UserProfile>) } : old,
      );
      // A first weekly goal gives the streak and Analytics' goal weeks something to count.
      if ("settings" in data) {
        queryClient.invalidateQueries({ queryKey: queryKeys.streak });
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics });
      }
      // Sex and age pick the group a strength comparison is made against.
      if ("sex" in data || "dateOfBirth" in data) {
        queryClient.invalidateQueries({ queryKey: queryKeys.strengthComparisons });
      }
    },
  });
}

export function useUpdateProfile({ silentError = false } = {}) {
  const queryClient = useQueryClient();
  return useMutation(updateProfileMutationOptions(queryClient, { silentError }));
}
