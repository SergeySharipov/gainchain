"use client";

import { Calendar, Brain, Hourglass } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { REST_DURATIONS } from "@/hooks/use-rest-timer";
import { Button } from "@/components/ui/button";
import { localDateString } from "@/lib/date";
import { cn } from "@/lib/utils";

export function WorkoutHeader({
  onCalendarClick,
  onAiFeedbackClick,
  onGoToToday,
  viewDate,
  restDuration,
  onRestDurationChange,
}: {
  onCalendarClick?: () => void;
  onAiFeedbackClick?: () => void;
  onGoToToday?: () => void;
  viewDate?: string;
  restDuration?: number;
  onRestDurationChange?: (sec: number) => void;
}) {
  const todayStr = localDateString();
  const isToday = !viewDate || viewDate === todayStr;
  const displayDate = viewDate ? new Date(viewDate + "T12:00:00") : new Date();
  const dateStr = displayDate.toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  return (
    <header className="page-bar flex items-center justify-between px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{dateStr}</span>
        {isToday && (
          <span className="bg-cyan/20 text-cyan text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
            Today
          </span>
        )}
        {!isToday && onGoToToday && (
          <button
            type="button"
            onClick={onGoToToday}
            className="bg-white/[0.08] text-muted-foreground hover:bg-white/[0.12] text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
          >
            Show today
          </button>
        )}
      </div>

      <div className="flex items-center gap-1">
        {onRestDurationChange && (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Rest timer duration"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/[0.05]",
                restDuration ? "text-cyan" : "text-muted-foreground",
              )}
            >
              <Hourglass className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {REST_DURATIONS.map((sec) => (
                <DropdownMenuItem
                  key={sec}
                  onClick={() => onRestDurationChange(sec)}
                  className={sec === restDuration ? "text-cyan" : undefined}
                >
                  {sec === 0 ? "Rest timer off" : `Rest ${sec}s`}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-label="AI feedback"
          onClick={onAiFeedbackClick}
        >
          <Brain className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-label="Choose date"
          onClick={onCalendarClick}
        >
          <Calendar className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}
