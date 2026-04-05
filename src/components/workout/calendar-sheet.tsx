"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCalendar } from "@/hooks/use-calendar";
import { cn, localDateString } from "@/lib/utils";
import type { MuscleGroup } from "@/types";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Map muscle groups to dot colors (max 3 dots per day)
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
  // 0=Sun -> convert to Mon=0
  const day = new Date(year, month - 1, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

export function CalendarSheet({
  open,
  onOpenChange,
  onSelectDate,
  selectedDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectDate: (date: string) => void;
  selectedDate?: string;
}) {
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());

  const { data: calendarDays = [] } = useCalendar(month, year);

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const monthName = new Date(year, month - 1).toLocaleString("en-US", {
    month: "long",
  });

  const todayStr = localDateString(today);

  const dayMap = new Map(calendarDays.map((d) => [d.date, d]));

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear(year - 1);
    } else setMonth(month - 1);
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear(year + 1);
    } else setMonth(month + 1);
  };

  const handleDayClick = (day: number) => {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    onSelectDate(dateStr);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="bg-navy-light border-glass-border rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-foreground">Calendar</SheetTitle>
        </SheetHeader>

        <div className="space-y-4 mb-8 px-2">
          {/* Month Navigation */}
          <div className="flex items-center justify-between px-2">
            <Button variant="ghost" size="icon" onClick={prevMonth}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <span className="font-semibold text-sm uppercase tracking-wider">
              {monthName} {year}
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

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-2">
            {/* Empty cells for offset */}
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}

            {/* Day cells */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const entry = dayMap.get(dateStr);
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === (selectedDate ?? todayStr);

              return (
                <button
                  key={day}
                  onClick={() => handleDayClick(day)}
                  className={cn(
                    "min-h-[43px] flex flex-col items-center py-2 rounded-lg transition-colors relative",
                    isSelected && "bg-cyan text-navy font-bold",
                    isToday && "ring-2 ring-cyan ring-inset",
                    !isSelected && "hover:bg-white/5",
                  )}
                >
                  <span className="text-sm leading-none">{day}</span>
                  {/* Muscle group dots — up to 4 per row */}
                  {entry && entry.muscleGroups.length > 0 && (
                    <div className="flex flex-wrap justify-center w-[30px] gap-0.5 mt-1.5">
                      {entry.muscleGroups.map((mg, idx) => (
                        <div
                          key={idx}
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            DOT_COLORS[mg],
                          )}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
