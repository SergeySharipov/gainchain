"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  mutationOptions,
  type QueryClient,
} from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export type UserProfile = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  dateOfBirth: string | null;
  heightCm: number | null;
  settings: { showAICoach?: boolean };
  createdAt: string;
  achievements: {
    id: string;
    type: string;
    unlockedAt: string;
  }[];
};

export function useProfile() {
  return useQuery<UserProfile>({
    queryKey: ["profile"],
    queryFn: () => apiFetch<UserProfile>("/api/profile"),
  });
}

export function updateProfileMutationOptions(
  queryClient: QueryClient,
  { silentError = false } = {},
) {
  return mutationOptions({
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    meta: {
      errorMessage: "Couldn't save your profile. Check your connection and try again.",
      silentError,
    },
    // Optimistic so toggles like the AI Coach switch flip on tap.
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: ["profile"] });
      const previous = queryClient.getQueryData<UserProfile>(["profile"]);
      queryClient.setQueryData<UserProfile>(["profile"], (old) =>
        old ? { ...old, ...(data as Partial<UserProfile>) } : old,
      );
      return { previous };
    },
    onError: (_error, _data, context) => {
      queryClient.setQueryData(["profile"], context?.previous);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<UserProfile>(["profile"], (old) =>
        old ? { ...old, ...(updated as Partial<UserProfile>) } : old,
      );
    },
  });
}

export function useUpdateProfile({ silentError = false } = {}) {
  const queryClient = useQueryClient();
  return useMutation(updateProfileMutationOptions(queryClient, { silentError }));
}
