"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { useCalendar } from "@/hooks/use-calendar";
import { MUSCLE_GROUP_CONFIG } from "@/lib/muscle-groups";
import { cn } from "@/lib/utils";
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
  onSelectSession,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectSession: (sessionId: string, date: string) => void;
}) {
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const { data: calendarDays = [] } = useCalendar(month, year);

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const monthName = new Date(year, month - 1).toLocaleString("en-US", {
    month: "long",
  });

  const todayStr = today.toISOString().split("T")[0];

  const dayMap = new Map(
    calendarDays.map((d) => [d.date, d])
  );

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(year - 1); }
    else setMonth(month - 1);
  };

  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(year + 1); }
    else setMonth(month + 1);
  };

  const handleDayClick = (day: number) => {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const entry = dayMap.get(dateStr);
    setSelectedDate(dateStr);
    setSelectedSessionId(entry?.sessionId ?? null);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="bg-navy-light border-glass-border rounded-t-2xl h-[85vh]">
        <SheetHeader>
          <SheetTitle className="text-foreground">Calendar</SheetTitle>
        </SheetHeader>

        <div className="space-y-4 mt-4">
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
              <div key={d} className="text-[10px] text-muted-foreground font-medium py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-y-1">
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
              const isSelected = dateStr === selectedDate;

              return (
                <button
                  key={day}
                  onClick={() => handleDayClick(day)}
                  className={cn(
                    "flex flex-col items-center justify-center py-1.5 rounded-lg transition-colors relative",
                    isToday && "bg-cyan text-navy font-bold",
                    isSelected && !isToday && "bg-white/10",
                    !isToday && !isSelected && "hover:bg-white/5"
                  )}
                >
                  <span className="text-sm">{day}</span>
                  {/* Muscle group dots */}
                  {entry && entry.muscleGroups.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5">
                      {entry.muscleGroups.slice(0, 3).map((mg, idx) => (
                        <div
                          key={idx}
                          className={cn("w-1.5 h-1.5 rounded-full", DOT_COLORS[mg])}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Info */}
          {selectedDate && (
            <div className="glass rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">
                  {new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                {selectedSessionId && dayMap.get(selectedDate)?.muscleGroups && (
                  <div className="flex gap-1">
                    {dayMap.get(selectedDate)!.muscleGroups.map((mg) => (
                      <span
                        key={mg}
                        className={cn(
                          "text-[10px] px-2 py-0.5 rounded-full text-white",
                          MUSCLE_GROUP_CONFIG[mg].bgColor
                        )}
                      >
                        {MUSCLE_GROUP_CONFIG[mg].label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {selectedSessionId ? (
                <div className="flex gap-2">
                  <Button
                    className="flex-1 bg-cyan text-navy hover:bg-cyan/90 font-semibold"
                    onClick={() => {
                      onSelectSession(selectedSessionId, selectedDate);
                      onOpenChange(false);
                    }}
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Exercises to Today
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center">
                  No workout on this day
                </p>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
