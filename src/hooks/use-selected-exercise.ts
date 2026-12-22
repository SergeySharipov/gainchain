"use client";

import { useCallback, useState } from "react";
import { APP_COOKIES } from "@/constants";
import { deleteCookie, getCookie, setCookie } from "@/lib/cookies";

/** The exercise log the user marked as current, kept in a cookie across visits. */
export function useSelectedExercise() {
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    getCookie(APP_COOKIES.SELECTED_EXERCISE_LOG),
  );

  /** Selects a log, or clears the selection when it's already the selected one. */
  const toggle = useCallback(
    (id: string) => {
      const next = id === selectedId ? null : id;
      setSelectedId(next);
      if (next) {
        setCookie(APP_COOKIES.SELECTED_EXERCISE_LOG, next);
      } else {
        deleteCookie(APP_COOKIES.SELECTED_EXERCISE_LOG);
      }
    },
    [selectedId],
  );

  return { selectedId, toggle };
}
