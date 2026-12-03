"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { MuscleGroup } from "@/types";

type CalendarDay = {
  date: string;
  muscleGroups: MuscleGroup[];
  sessionId: string;
  attended: boolean;
};

export function useCalendar(month: number, year: number) {
  return useQuery<CalendarDay[]>({
    queryKey: ["calendar", year, month],
    queryFn: () =>
      apiFetch(`/api/calendar?month=${month}&year=${year}`),
  });
}
