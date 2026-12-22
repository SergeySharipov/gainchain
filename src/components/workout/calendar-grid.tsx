"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCalendar } from "@/hooks/use-calendar";
import { useSlideIn } from "@/hooks/use-slide-in";
import { cn } from "@/lib/utils";
import { localDateString } from "@/lib/date";
import type { MuscleGroup } from "@/types";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DOT_COLORS: Record<MuscleGroup, string> = {
  BACK: "bg-muscle-back",
  BICEPS: "bg-muscle-biceps",
  CHEST: "bg-muscle-chest",
  LEGS: "bg-muscle-legs",
  SHOULDERS: "bg-muscle-shoulders",
  ABS: "bg-muscle-abs",
  TRICEPS: "bg-muscle-triceps",
  CALVES: "bg-muscle-calves",
  FOREARMS: "bg-muscle-forearms",
  TRAPS: "bg-muscle-traps",
  CARDIO: "bg-muscle-cardio",
};

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  const day = new Date(year, month - 1, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

export function CalendarGrid({
  selectedDate,
  onSelectDate,
  month,
  year,
  onMonthChange,
  onYearChange,
}: {
  selectedDate?: string;
  onSelectDate: (date: string) => void;
  month?: number;
  year?: number;
  onMonthChange?: (month: number) => void;
  onYearChange?: (year: number) => void;
}) {
  const today = new Date();

  // Internal state used when this component is uncontrolled (no month/year props passed)
  const [internalMonth, setInternalMonth] = useState(() => month ?? today.getMonth() + 1);
  const [internalYear, setInternalYear] = useState(() => year ?? today.getFullYear());

  // Prefer controlled values when provided, fall back to internal state
  const currentMonth = month ?? internalMonth;
  const currentYear = year ?? internalYear;

  const { data: calendarDays = [], isLoading } = useCalendar(currentMonth, currentYear);

  const monthKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}`;
  const slideIn = useSlideIn(monthKey);

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth);

  const monthName = new Date(currentYear, currentMonth - 1).toLocaleString("en-US", {
    month: "long",
  });

  const todayStr = localDateString(today);
  const dayMap = new Map(calendarDays.map((d) => [d.date, d]));

  const prevMonth = () => {
    if (currentMonth === 1) {
      onMonthChange?.(12);
      onYearChange?.(currentYear - 1);
      setInternalMonth(12);
      setInternalYear(currentYear - 1);
    } else {
      onMonthChange?.(currentMonth - 1);
      setInternalMonth(currentMonth - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 12) {
      onMonthChange?.(1);
      onYearChange?.(currentYear + 1);
      setInternalMonth(1);
      setInternalYear(currentYear + 1);
    } else {
      onMonthChange?.(currentMonth + 1);
      setInternalMonth(currentMonth + 1);
    }
  };

  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipeStart.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    // swipe left → next month, right → previous
    if (dx < 0) nextMonth();
    else prevMonth();
  };

  return (
    <div className="space-y-4" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {/* Month Navigation */}
      <div className="flex items-center justify-between px-2">
        <Button variant="ghost" size="icon" onClick={prevMonth}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <span className="relative font-semibold text-sm">
          {monthName} {currentYear}
          {isLoading && (
            <Spinner
              aria-label="Loading workouts"
              className="absolute top-0.5 left-full ml-2 text-muted-foreground"
            />
          )}
        </span>
        <Button variant="ghost" size="icon" onClick={nextMonth}>
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 text-center">
        {DAY_NAMES.map((d) => (
          <div
            key={d}
            className="text-xs text-muted-foreground font-medium py-1"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Calendar Grid — always reserve room for 6 week rows (6×43px + 5×8px gaps)
          so months with 5 rows don't make the content below jump. */}
      <div className="-mx-2 overflow-x-clip px-2">
        <div
          key={monthKey}
          className={cn("grid grid-cols-7 content-start gap-2 min-h-[298px]", slideIn)}
        >
          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = `${monthKey}-${String(day).padStart(2, "0")}`;
            const entry = dayMap.get(dateStr);
            const isToday = dateStr === todayStr;
            const isSelected = selectedDate
              ? dateStr === selectedDate
              : dateStr === todayStr;

            return (
              <button
                // Keyed by full date, not day number: with key={day} the same DOM
                // button is reused across months and transition-colors animates
                // the old month's highlight (e.g. the 10th) fading out.
                key={dateStr}
                onClick={() => onSelectDate(dateStr)}
                className={cn(
                  "min-h-[43px] flex flex-col items-center py-2 rounded-lg transition-colors relative",
                  isSelected && "bg-primary/20 font-bold text-foreground",
                  isToday && "ring-1 ring-primary ring-inset",
                  !isSelected && "hover:bg-white/5",
                )}
              >
                <span className="text-sm leading-none">{day}</span>
                {entry && entry.muscleGroups.length > 0 && (
                  <div className="flex flex-wrap justify-center w-[30px] gap-0.5 mt-1.5">
                    {entry.muscleGroups.map((mg, idx) => (
                      <div
                        key={idx}
                        className={cn("w-1.5 h-1.5 rounded-full", DOT_COLORS[mg])}
                      />
                    ))}
                  </div>
                )}
                {entry && entry.attended && entry.muscleGroups.length === 0 && (
                  <div className="w-1.5 h-1.5 rounded-full mt-1.5 bg-foreground/60" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
