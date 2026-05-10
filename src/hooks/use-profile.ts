"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export type UserProfile = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  dateOfBirth: string | null;
  heightCm: number | null;
  settings: { showAICoach?: boolean; weightUnit?: "lb" | "kg" };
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

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData<UserProfile>(["profile"], (old) =>
        old ? { ...old, ...(updated as Partial<UserProfile>) } : old,
      );
    },
  });
}
