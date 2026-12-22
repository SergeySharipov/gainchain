"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarGrid } from "./calendar-grid";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { cn } from "@/lib/utils";
import { ChevronLeft, Check } from "lucide-react";
import type { WorkoutSessionWithDetails, MuscleGroup } from "@/types";

function useSessionForDate(date: string) {
  return useQuery<WorkoutSessionWithDetails | null>({
    queryKey: queryKeys.session(date),
    queryFn: () => apiFetch(`/api/workout-sessions?date=${date}`),
  });
}

function ExerciseSelector({
  date,
  adding,
  onAdd,
  onBack,
}: {
  date: string;
  adding: boolean;
  onAdd: (exerciseIds: string[]) => void;
  onBack: () => void;
}) {
  const { data: session, isLoading } = useSessionForDate(date);

  // Deduplicate exercises by exerciseId
  const exercises = session
    ? Array.from(
        new Map(
          session.exerciseLogs.map((log) => [log.exercise.id, log.exercise])
        ).values()
      )
    : [];

  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Select all by default when exercises load
  useEffect(() => {
    if (exercises.length > 0) {
      setSelected(new Set(exercises.map((e) => e.id)));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const displayDate = new Date(date + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={onBack}
          className="p-1 -ml-1 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold">{displayDate}</span>
      </div>

      {isLoading ? (
        <div role="status" aria-label="Loading exercises" className="flex-1 space-y-1 pr-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex h-10 items-center gap-3 px-3">
              <Skeleton className="size-5 rounded-full" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="ml-auto h-3 w-12" />
            </div>
          ))}
        </div>
      ) : exercises.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-center">
          <div>
            <p className="text-muted-foreground text-sm">No exercises on this day</p>
            <button
              onClick={onBack}
              className="mt-3 text-sm text-primary hover:text-primary/80 transition-colors"
            >
              Choose another day
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {exercises.map((ex) => {
              const isSelected = selected.has(ex.id);
              const config = MUSCLE_GROUP_CONFIG[ex.muscleGroup as MuscleGroup];
              return (
                <button
                  key={ex.id}
                  onClick={() => toggle(ex.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all",
                    isSelected
                      ? "bg-white/[0.08]"
                      : "opacity-40 hover:opacity-60",
                  )}
                >
                  <div
                    className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors",
                      isSelected
                        ? "bg-primary border-primary"
                        : "border-white/30",
                    )}
                  >
                    {isSelected && (
                      <Check className="h-3 w-3 text-primary-foreground" strokeWidth={3} />
                    )}
                  </div>
                  <span className="text-sm flex-1 text-left">{ex.name}</span>
                  <span className={cn("text-xs font-semibold", config?.color)}>
                    {config?.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-4">
            <Button
              className="w-full bg-primary text-primary-foreground font-semibold hover:bg-primary/90"
              pending={adding}
              disabled={selected.size === 0}
              onClick={() => onAdd(Array.from(selected))}
            >
              {adding
                ? "Adding…"
                : `Add ${selected.size} Exercise${selected.size !== 1 ? "s" : ""}`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function AddFromDaySheet({
  open,
  onOpenChange,
  onAddExercises,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddExercises: (exerciseIds: string[]) => Promise<void>;
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  // Owned here (not inside CalendarGrid) because the grid unmounts while a day
  // is being inspected; going back must land on the month that was being browsed.
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year, setYear] = useState(() => new Date().getFullYear());

  const resetView = () => {
    const now = new Date();
    setSelectedDate(null);
    setMonth(now.getMonth() + 1);
    setYear(now.getFullYear());
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) resetView();
    onOpenChange(next);
  };

  const handleAdd = async (exerciseIds: string[]) => {
    setIsAdding(true);
    try {
      await onAddExercises(exerciseIds);
      onOpenChange(false);
      resetView();
    } catch {
      // Keep the sheet open; the mutation cache shows the error toast.
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        initialFocus={false}
        className="h-[80vh]"
      >
        <SheetHeader>
          <SheetTitle className="text-foreground">
            {selectedDate ? "Select Exercises" : "Choose a Day"}
          </SheetTitle>
        </SheetHeader>

        <div className="px-2 pb-4 flex flex-col" style={{ height: "calc(100% - 4rem)" }}>
          {!selectedDate ? (
            <CalendarGrid
              onSelectDate={setSelectedDate}
              month={month}
              year={year}
              onMonthChange={setMonth}
              onYearChange={setYear}
            />
          ) : (
            <ExerciseSelector
              date={selectedDate}
              adding={isAdding}
              onAdd={handleAdd}
              onBack={() => setSelectedDate(null)}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
