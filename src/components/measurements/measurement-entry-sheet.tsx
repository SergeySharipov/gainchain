"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { NumberPad, PadValue, applyPadKey } from "@/components/ui/number-pad";
import { cn } from "@/lib/utils";
import {
  useCreateMeasurement,
  useUpdateMeasurement,
} from "@/hooks/use-measurements";
import type { MeasurementPoint } from "@/hooks/use-measurements";
import { formatDateOnly, localDateString } from "@/lib/date";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryKey: string;
  categoryLabel: string;
  unit: string;
  /** The category's entries, to tell when a new one takes an old one's day. */
  entries: MeasurementPoint[];
  editEntry?: MeasurementPoint | null;
};

type BodyProps = {
  categoryKey: string;
  unit: string;
  entries: MeasurementPoint[];
  editEntry?: MeasurementPoint | null;
  today: string;
  onClose: () => void;
};

function MeasurementSheetBody({
  categoryKey,
  unit,
  entries,
  editEntry,
  today,
  onClose,
}: BodyProps) {
  const [value, setValue] = useState(editEntry ? String(editEntry.value) : "");
  // The pad starts open, since a value is what the sheet is for. While `fresh`,
  // the first digit replaces the value instead of appending to it.
  const [padOpen, setPadOpen] = useState(true);
  const [fresh, setFresh] = useState(true);
  const [date, setDate] = useState(editEntry ? editEntry.date : today);

  const pressKey = (key: string) => {
    const text = applyPadKey(value, fresh, key, { allowDecimal: true, maxDigits: 4 });
    if (text === null) return;
    setValue(text);
    setFresh(false);
  };

  // Tapping highlights the whole value; tapping it again while highlighted closes the pad.
  const togglePad = () => {
    setPadOpen(!(padOpen && fresh));
    setFresh(true);
  };

  const create = useCreateMeasurement();
  const update = useUpdateMeasurement();

  const isEditing = !!editEntry;
  // One entry a day, so logging onto a day that has one overwrites it. As the
  // entries were on opening: after saving, the new one would match itself.
  const [entriesBefore] = useState(entries);
  const replaced = isEditing ? undefined : entriesBefore.find((e) => e.date === date);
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
        <span className="text-xs text-muted-foreground">Value ({unit})</span>
        <button
          type="button"
          aria-label={`Value in ${unit}: ${value || "0"}`}
          aria-pressed={padOpen}
          onClick={togglePad}
          className={cn(
            "flex w-full items-center rounded-xl border bg-white/[0.06] px-4 py-3 text-left tabular-nums text-lg outline-none transition-colors",
            padOpen ? "border-primary text-primary" : "border-white/[0.08] text-foreground",
          )}
        >
          <PadValue text={value} active={padOpen} fresh={fresh} />
          <span className="ml-auto text-sm text-muted-foreground">{unit}</span>
        </button>
      </div>

      {padOpen && (
        <NumberPad allowDecimal onKey={pressKey} onDone={() => setPadOpen(false)} />
      )}

      <div className="space-y-1.5">
        <label className="text-xs text-muted-foreground">Date</label>
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          className="w-full bg-white/[0.06] border border-white/[0.08] rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-white/20 [color-scheme:dark]"
        />
        <p role="status" className="text-xs text-muted-foreground empty:hidden">
          {replaced &&
            `Replaces ${
              date === today
                ? "today's entry"
                : `the entry from ${formatDateOnly(date, { month: "short", day: "numeric" })}`
            } (${replaced.value} ${replaced.unit}).`}
        </p>
      </div>

      <Button
        className="w-full"
        pending={isPending}
        disabled={!(parseFloat(value) > 0)}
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
  entries,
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
          // Remount for each entry, so the form starts from that entry's values.
          key={`${categoryKey}:${editEntry?.id ?? "new"}`}
          categoryKey={categoryKey}
          unit={unit}
          entries={entries}
          editEntry={editEntry}
          today={today}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
