"use client";

import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  useCreateMeasurement,
  useUpdateMeasurement,
} from "@/hooks/use-measurements";
import type { MeasurementPoint } from "@/hooks/use-measurements";
import { localDateString } from "@/lib/date";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryKey: string;
  categoryLabel: string;
  unit: string;
  editEntry?: MeasurementPoint | null;
};

type BodyProps = {
  categoryKey: string;
  unit: string;
  editEntry?: MeasurementPoint | null;
  today: string;
  onClose: () => void;
};

function MeasurementSheetBody({
  categoryKey,
  unit,
  editEntry,
  today,
  onClose,
}: BodyProps) {
  const [value, setValue] = useState(editEntry ? String(editEntry.value) : "");
  const [date, setDate] = useState(editEntry ? editEntry.date : today);

  useEffect(() => {
    setValue(editEntry ? String(editEntry.value) : "");
    setDate(editEntry ? editEntry.date : today);
  }, [editEntry, today]);

  const create = useCreateMeasurement();
  const update = useUpdateMeasurement();

  const isEditing = !!editEntry;
  const isPending = create.isPending || update.isPending;

  async function handleSubmit() {
    const num = parseFloat(value);
    if (isNaN(num) || num <= 0) return;

    try {
      if (isEditing) {
        await update.mutateAsync({ id: editEntry!.id, value: num, date });
      } else {
        await create.mutateAsync({ type: categoryKey, value: num, unit, date });
      }
    } catch {
      return; // Keep the sheet open; the mutation cache shows the error toast.
    }
    onClose();
  }

  return (
    <div className="px-4 pb-4 space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground">
          Value ({unit})
        </label>
        <div className="relative">
          <input
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="0"
            className="w-full bg-white/[0.06] border border-white/[0.08] rounded-xl px-4 py-3 text-lg font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/20"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {unit}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground">Date</label>
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          className="w-full bg-white/[0.06] border border-white/[0.08] rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-white/20 [color-scheme:dark]"
        />
      </div>

      <Button
        className="w-full"
        disabled={!value || isPending}
        onClick={handleSubmit}
      >
        {isPending
          ? "Saving…"
          : isEditing
            ? "Save Changes"
            : "Log Measurement"}
      </Button>
    </div>
  );
}

export function MeasurementEntrySheet({
  open,
  onOpenChange,
  categoryKey,
  categoryLabel,
  unit,
  editEntry,
}: Props) {
  const today = localDateString();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="pb-safe"
      >
        <SheetHeader>
          <SheetTitle>
            {editEntry ? "Edit" : "Log"} {categoryLabel}
          </SheetTitle>
        </SheetHeader>

        <MeasurementSheetBody
          categoryKey={categoryKey}
          unit={unit}
          editEntry={editEntry}
          today={today}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
