"use client";

import { useState } from "react";
import { Flame } from "lucide-react";
import { WeekTracker } from "@/components/streak/week-tracker";
import { Button } from "@/components/ui/button";

const STREAK = 19;
const FRIDAY = 5;

/**
 * The home screen's habit card to try on the landing page: a third gym day
 * meets a 3-a-week goal, which adds a week to the streak, as HabitCard does.
 */
export function PlayableWeek() {
  const [trained, setTrained] = useState(false);
  const weekDays = [false, true, false, true, false, trained, false];

  return (
    <section aria-label="Try finishing a week" className="w-full max-w-[320px] space-y-4 rounded-3xl bg-background p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{trained ? "Gym day recorded" : "1 rest day so far"}</h3>
        <span className="flex items-center gap-1 text-lg font-semibold text-primary tabular-nums">
          <Flame className="h-5 w-5" aria-hidden />
          <span key={String(trained)} className={trained ? "animate-in zoom-in-50 duration-300 motion-reduce:animate-none" : ""}>
            {trained ? STREAK + 1 : STREAK}
          </span>
          <span className="sr-only"> weeks in a row on goal</span>
        </span>
      </div>
      <WeekTracker weekDays={weekDays} todayIndex={FRIDAY} />
      <p role="status" className="text-center text-sm text-foreground/80">
        {trained ? "Weekly goal met. Nice." : "2 of 3 this week"}
      </p>
      <Button
        variant={trained ? "outline" : "default"}
        className="h-11 w-full rounded-full"
        onClick={() => setTrained(!trained)}
      >
        {trained ? "Undo" : "Mark as gym day"}
      </Button>
    </section>
  );
}
