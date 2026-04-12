"use client";

import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCreateCategory, useUpdateCategory } from "@/hooks/use-measurements";
import type { MeasurementCategory } from "@/hooks/use-measurements";

const PRESET_COLORS = [
  "#00e5ff", "#a78bfa", "#f472b6", "#34d399",
  "#fb923c", "#facc15", "#60a5fa", "#f87171",
  "#4ade80", "#e879f9",
];

const COMMON_UNITS = ["cm", "lb", "kg", "in", "%", "mmHg", "bpm"];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editCategory?: MeasurementCategory | null;
};

export function MeasurementCategorySheet({ open, onOpenChange, editCategory }: Props) {
  const [label, setLabel] = useState("");
  const [unit, setUnit] = useState("cm");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [customUnit, setCustomUnit] = useState("");

  const create = useCreateCategory();
  const update = useUpdateCategory();

  const isEditing = !!editCategory;
  const isPending = create.isPending || update.isPending;

  useEffect(() => {
    if (open) {
      if (editCategory) {
        setLabel(editCategory.label);
        setColor(editCategory.color);
        const knownUnit = COMMON_UNITS.includes(editCategory.unit);
        setUnit(knownUnit ? editCategory.unit : "custom");
        setCustomUnit(knownUnit ? "" : editCategory.unit);
      } else {
        setLabel("");
        setUnit("cm");
        setColor(PRESET_COLORS[0]);
        setCustomUnit("");
      }
    }
  }, [open, editCategory]);

  const effectiveUnit = unit === "custom" ? customUnit : unit;

  async function handleSubmit() {
    if (!label.trim() || !effectiveUnit.trim()) return;

    if (isEditing) {
      await update.mutateAsync({
        id: editCategory!.id,
        label: label.trim(),
        unit: effectiveUnit.trim(),
        color,
      });
    } else {
      const key = label.trim().toLowerCase().replace(/\s+/g, "_") + "_" + Date.now();
      await create.mutateAsync({
        key,
        label: label.trim(),
        unit: effectiveUnit.trim(),
        color,
      });
    }
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="bg-navy-light border-glass-border rounded-t-2xl pb-safe">
        <SheetHeader>
          <SheetTitle>{isEditing ? "Edit" : "New"} Category</SheetTitle>
        </SheetHeader>

        <div className="px-4 pb-4 space-y-4">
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
            <label className="text-xs text-muted-foreground">Color</label>
            <div className="flex gap-2 flex-wrap">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-8 h-8 rounded-full border-2 transition-all ${
                    color === c ? "border-white scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <Button
            className="w-full"
            disabled={!label.trim() || !effectiveUnit.trim() || isPending}
            onClick={handleSubmit}
          >
            {isPending ? "Saving…" : isEditing ? "Save Changes" : "Create Category"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
