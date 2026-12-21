"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSetUpCategories } from "@/hooks/use-measurements";
import {
  LENGTH_UNITS,
  MEASUREMENT_PRESETS,
  presetUnit,
  WEIGHT_KEY,
  WEIGHT_UNITS,
  type LengthUnit,
  type WeightUnit,
} from "@/lib/measurement-presets";
import { cn } from "@/lib/utils";

function UnitChoice<U extends string>({
  label,
  units,
  value,
  onPick,
}: {
  label: string;
  units: readonly U[];
  value: U;
  onPick: (unit: U) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <span className="w-11 text-xs text-muted-foreground">{label}</span>
      {units.map((unit) => (
        <button
          key={unit}
          type="button"
          aria-pressed={value === unit}
          onClick={() => onPick(unit)}
          className={cn(
            "h-9 min-w-11 rounded-lg border px-3 text-sm transition-colors",
            value === unit
              ? "bg-white/15 border-white/30 text-foreground"
              : "bg-white/[0.04] border-white/[0.08] text-muted-foreground",
          )}
        >
          {unit}
        </button>
      ))}
    </div>
  );
}

/** Asks a new user what to track. Weight is always on. */
export function MeasurementPicker() {
  const [picked, setPicked] = useState<string[]>([]);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("lb");
  const [lengthUnit, setLengthUnit] = useState<LengthUnit>("cm");
  const setUp = useSetUpCategories();

  function toggle(key: string) {
    setPicked((keys) => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]));
  }

  return (
    <div className="bg-card rounded-xl p-4 space-y-4">
      <div className="space-y-1">
        <h2 className="font-semibold">What do you want to track?</h2>
        <p className="text-sm text-muted-foreground">
          You can add your own or remove these later. Weight stays, as it&apos;s used to compare your
          strength.
        </p>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <UnitChoice label="Weight" units={WEIGHT_UNITS} value={weightUnit} onPick={setWeightUnit} />
        <UnitChoice label="Length" units={LENGTH_UNITS} value={lengthUnit} onPick={setLengthUnit} />
      </div>

      <div className="divide-y divide-white/[0.05]">
        {MEASUREMENT_PRESETS.map((preset) => {
          const locked = preset.key === WEIGHT_KEY;
          const checked = locked || picked.includes(preset.key);
          return (
            <button
              key={preset.key}
              type="button"
              role="checkbox"
              aria-checked={checked}
              disabled={locked}
              onClick={() => toggle(preset.key)}
              className="flex h-11 w-full items-center gap-3 text-left text-sm"
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border",
                  checked ? "border-primary bg-primary text-primary-foreground" : "border-white/30",
                  locked && "opacity-50",
                )}
              >
                {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              <span className="flex-1 font-medium">{preset.label}</span>
              <span className="text-xs text-muted-foreground">
                {locked && "Always on · "}
                {presetUnit(preset, { weight: weightUnit, length: lengthUnit })}
              </span>
            </button>
          );
        })}
      </div>

      <Button
        className="h-11 w-full font-semibold"
        disabled={setUp.isPending}
        onClick={() => setUp.mutate({ keys: picked, weightUnit, lengthUnit })}
      >
        {setUp.isPending ? "Saving…" : picked.length > 0 ? "Start tracking" : "Track weight only"}
      </Button>
    </div>
  );
}
