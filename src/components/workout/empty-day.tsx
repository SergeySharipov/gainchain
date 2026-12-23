"use client";

import { Button } from "@/components/ui/button";
import { TodayPanel } from "@/components/workout/today-panel";
import { useSetAttended } from "@/hooks/use-workout-session";
import { showSuccessToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { showedUpMessage } from "@/lib/win";

/** A day without exercises: ways to start one, or to record the visit alone. */
export function EmptyDay({
  date,
  isToday,
  isFutureDay,
  attended,
  onOpenPicker,
  onAddExercises,
}: {
  date: string;
  isToday: boolean;
  isFutureDay: boolean;
  attended: boolean;
  onOpenPicker: () => void;
  onAddExercises: (exerciseIds: string[]) => Promise<void>;
}) {
  const setAttended = useSetAttended();

  return (
    <div>
      {isToday && (
        <TodayPanel today={date} onAdd={onAddExercises} />
      )}
      <div
        className={cn(
          "flex flex-col items-center justify-center text-center",
          isToday ? "py-6" : "py-20",
        )}
      >
        {!isToday && (
          <>
            <div className="text-4xl mb-4">🏋️</div>
            <h2 className="text-lg font-semibold mb-1">No exercises yet</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Tap + to start your workout
            </p>
          </>
        )}
        <button
          onClick={onOpenPicker}
          className="h-10 px-6 rounded-full bg-primary text-primary-foreground font-semibold text-sm"
        >
          {isToday ? "Start with an exercise" : "Add First Exercise"}
        </button>
        {attended ? (
          <p className="mt-4 text-sm text-primary">
            ✓ Gym day recorded{" "}
            <button
              onClick={() => setAttended.mutate({ date, attended: false })}
              disabled={setAttended.isPending}
              className="ml-1 underline text-muted-foreground"
            >
              Undo
            </button>
          </p>
        ) : !isFutureDay && (
          <Button
            onClick={() =>
              setAttended.mutate(
                { date, attended: true },
                { onSuccess: () => showSuccessToast(showedUpMessage()) },
              )
            }
            pending={setAttended.isPending}
            variant="secondary"
            className="mt-3 h-10 px-6 rounded-full active:bg-white/15"
          >
            Mark as gym day
          </Button>
        )}
      </div>
    </div>
  );
}
