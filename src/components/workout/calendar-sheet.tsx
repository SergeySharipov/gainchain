"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CalendarGrid } from "./calendar-grid";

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

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const isTodaySelected = (selectedDate ?? todayStr) === todayStr;

  const handleSelectDate = (date: string) => {
    onSelectDate(date);
    onOpenChange(false);
  };

  const goToToday = () => {
    setMonth(today.getMonth() + 1);
    setYear(today.getFullYear());
    handleSelectDate(todayStr);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="bg-navy-light border-glass-border rounded-t-2xl"
      >
        <SheetHeader>
          <div className="relative flex items-center">
            <SheetTitle className="text-foreground">Calendar</SheetTitle>
            {!isTodaySelected && (
              <Button
                variant="outline"
                size="sm"
                onClick={goToToday}
                className="absolute left-1/2 -translate-x-1/2 bg-transparent text-cyan border-cyan hover:bg-transparent hover:text-cyan text-xs h-7 px-3"
              >
                Today
              </Button>
            )}
          </div>
        </SheetHeader>

        <div className="space-y-4 mb-8 px-2">
          <CalendarGrid
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            month={month}
            year={year}
            onMonthChange={setMonth}
            onYearChange={setYear}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
