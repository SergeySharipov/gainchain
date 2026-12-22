"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { DeleteCategory } from "@/components/measurements/delete-category";
import { useCreateCategory, useUpdateCategory } from "@/hooks/use-measurements";
import type { MeasurementCategory, GainDirection } from "@/hooks/use-measurements";
import {
  lengthUnitInUse,
  presetUnit,
  unusedPresets,
  WEIGHT_KEY,
  type MeasurementPreset,
} from "@/lib/measurement-presets";

const COMMON_UNITS = ["cm", "lb", "kg", "in", "%", "mmHg", "bpm"];

const GAIN_DIRECTIONS: { value: GainDirection; label: string; description: string }[] = [
  { value: "good", label: "Good", description: "Gaining is positive" },
  { value: "neutral", label: "Neutral", description: "No preference" },
  { value: "bad", label: "Bad", description: "Gaining is negative" },
];

/** A key for a category the user named themselves, unique among their categories. */
function customKey(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, "_") + "_" + Date.now();
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editCategory?: MeasurementCategory | null;
  /** The user's categories, so only measurements they don't have are suggested. */
  categories: MeasurementCategory[];
};

export function MeasurementCategorySheet({ open, onOpenChange, editCategory, categories }: Props) {
  const isKnownEditUnit = !!editCategory && COMMON_UNITS.includes(editCategory.unit);
  const initialUnit = editCategory
    ? (isKnownEditUnit ? editCategory.unit : "custom")
    : "cm";
  const initialCustomUnit = isKnownEditUnit || !editCategory ? "" : editCategory.unit;
  const [label, setLabel] = useState(editCategory?.label ?? "");
  const [unit, setUnit] = useState(initialUnit);
  const [customUnit, setCustomUnit] = useState(initialCustomUnit);
  const [gainDirection, setGainDirection] = useState<GainDirection>(editCategory?.gainDirection ?? "neutral");

  const create = useCreateCategory();
  const update = useUpdateCategory();

  const isEditing = !!editCategory;
  const isPending = create.isPending || update.isPending;

  const suggestions = isEditing ? [] : unusedPresets(categories);

  function fillFrom(preset: MeasurementPreset) {
    setLabel(preset.label);
    setUnit(presetUnit(preset, { weight: "lb", length: lengthUnitInUse(categories) }));
    setGainDirection(preset.gainDirection);
  }

  const effectiveUnit = unit === "custom" ? customUnit : unit;

  async function handleSubmit() {
    if (!label.trim() || !effectiveUnit.trim()) return;

    try {
      if (isEditing) {
        await update.mutateAsync({
          id: editCategory!.id,
          label: label.trim(),
          unit: effectiveUnit.trim(),
          gainDirection,
        });
      } else {
        const preset = suggestions.find((p) => p.label.toLowerCase() === label.trim().toLowerCase());
        const key = preset?.key ?? customKey(label);
        await create.mutateAsync({
          key,
          label: label.trim(),
          unit: effectiveUnit.trim(),
          gainDirection,
        });
      }
    } catch {
      return; // Keep the sheet open; the mutation cache shows the error toast.
    }
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="pb-safe">
        <SheetHeader>
          <SheetTitle>{isEditing ? "Edit" : "New"} Category</SheetTitle>
        </SheetHeader>

        <div className="px-4 pb-4 space-y-4">
          {suggestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Suggestions</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => fillFrom(preset)}
                    className="px-3 py-1.5 rounded-lg text-sm border bg-white/[0.04] border-white/[0.08] text-muted-foreground active:bg-white/15"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Name</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Neck, Hips, Body Fat"
              className="w-full bg-white/[0.06] border border-white/[0.08] rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Unit</label>
            <div className="flex flex-wrap gap-2">
              {COMMON_UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                    unit === u
                      ? "bg-white/15 border-white/30 text-foreground"
                      : "bg-white/[0.04] border-white/[0.08] text-muted-foreground"
                  }`}
                >
                  {u}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setUnit("custom")}
                className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                  unit === "custom"
                    ? "bg-white/15 border-white/30 text-foreground"
                    : "bg-white/[0.04] border-white/[0.08] text-muted-foreground"
                }`}
              >
                custom
              </button>
            </div>
            {unit === "custom" && (
              <input
                type="text"
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value)}
                placeholder="Enter unit"
                className="w-full bg-white/[0.06] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/20"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Gain direction</label>
            <div className="grid grid-cols-3 gap-2">
              {GAIN_DIRECTIONS.map(({ value, label: dirLabel, description }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setGainDirection(value)}
                  className={`flex flex-col items-center gap-0.5 px-3 py-2.5 rounded-xl text-sm border transition-colors ${
                    gainDirection === value
                      ? value === "good"
                        ? "bg-success/15 border-success/40 text-success"
                        : value === "bad"
                        ? "bg-destructive/15 border-destructive/40 text-destructive"
                        : "bg-white/15 border-white/30 text-foreground"
                      : "bg-white/[0.04] border-white/[0.08] text-muted-foreground"
                  }`}
                >
                  <span className="font-medium">{dirLabel}</span>
                  <span className="text-xs opacity-70">{description}</span>
                </button>
              ))}
            </div>
          </div>

          <Button
            className="w-full"
            pending={isPending}
            disabled={!label.trim() || !effectiveUnit.trim()}
            onClick={handleSubmit}
          >
            {isPending ? "Saving…" : isEditing ? "Save Changes" : "Create Category"}
          </Button>

          {editCategory && editCategory.key !== WEIGHT_KEY && (
            <DeleteCategory category={editCategory} onDeleted={() => onOpenChange(false)} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
