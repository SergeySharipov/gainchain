"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

type MomentumData = {
  sessionsThisMonth: number;
  sessionsLastMonth: number;
  typicalGapDays: number | null;
  daysSinceLast: number | null;
  gymDayDates: string[];
};

export function useMomentum() {
  return useQuery<MomentumData>({
    queryKey: ["momentum"],
    queryFn: () => apiFetch("/api/gym-days/momentum"),
  });
}
