"use client";

import { Calendar, Brain, Hourglass, MoreVertical, Trash2 } from "lucide-react";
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
  onRemoveAll,
  viewDate,
  restDuration,
  onRestDurationChange,
}: {
  onCalendarClick?: () => void;
  onAiFeedbackClick?: () => void;
  onGoToToday?: () => void;
  onRemoveAll?: () => void;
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
    <header className="page-bar flex h-9 box-content items-center justify-between px-4 pt-5 pb-3">
      <div className="flex items-center gap-2">
        <h1 className="whitespace-nowrap text-lg font-bold leading-tight">{dateStr}</h1>
        {isToday && (
          <span className="whitespace-nowrap rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
            Today
          </span>
        )}
        {!isToday && onGoToToday && (
          <button
            type="button"
            onClick={onGoToToday}
            className="flex h-8 items-center whitespace-nowrap rounded-full bg-secondary px-3 text-xs font-semibold text-foreground active:bg-white/15"
          >
            Show today
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center">
        {onRestDurationChange && (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Rest timer duration"
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-full hover:bg-white/[0.06]",
                restDuration ? "text-primary" : "text-foreground",
              )}
            >
              <Hourglass className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {REST_DURATIONS.map((sec) => (
                <DropdownMenuItem
                  key={sec}
                  onClick={() => onRestDurationChange(sec)}
                  className={sec === restDuration ? "text-primary" : undefined}
                >
                  {sec === 0 ? "Rest timer off" : `Rest ${sec}s`}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          variant="ghost"
          size="icon-lg"
          className="rounded-full text-foreground"
          aria-label="AI feedback"
          onClick={onAiFeedbackClick}
        >
          <Brain className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          className="rounded-full text-foreground"
          aria-label="Choose date"
          onClick={onCalendarClick}
        >
          <Calendar className="h-5 w-5" />
        </Button>
        {onRemoveAll && (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="More"
              className="inline-flex size-9 items-center justify-center rounded-full text-foreground hover:bg-white/[0.06]"
            >
              <MoreVertical className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onRemoveAll} className="text-destructive">
                <Trash2 className="h-4 w-4" />
                Remove all
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}
