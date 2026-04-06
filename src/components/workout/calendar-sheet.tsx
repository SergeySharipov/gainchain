"use client";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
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
  const handleSelectDate = (date: string) => {
    onSelectDate(date);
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
          <CalendarGrid
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
