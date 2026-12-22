"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useExercises } from "@/hooks/use-exercises";
import type { MeasurementCategory } from "@/hooks/use-measurements";
import { cn } from "@/lib/utils";

export const goalInputClass =
  "w-full bg-white/[0.06] border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50";

export function GoalField({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground mb-2 font-medium">{label}</p>
      {children}
    </div>
  );
}

/** A row of buttons to pick one of a few values. */
export function ChoiceButtons<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "flex-1 py-2 rounded-lg text-sm font-medium transition-colors",
            value === option.value
              ? "bg-foreground text-background"
              : "bg-white/[0.06] text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const MAX_RESULTS = 40;

/** Search for an exercise, or see the chosen one. `value` is empty until one is picked. */
export function ExerciseChooser({
  value,
  onChange,
}: {
  value: string;
  onChange: (exerciseId: string) => void;
}) {
  const { data: exercises = [] } = useExercises();
  const [search, setSearch] = useState("");

  const results = useMemo(() => {
    const query = search.trim() ? search.toLowerCase() : "";
    return exercises.filter((e) => e.name.toLowerCase().includes(query)).slice(0, MAX_RESULTS);
  }, [exercises, search]);

  const selected = exercises.find((e) => e.id === value);

  if (selected) {
    return (
      <div className="flex items-center justify-between bg-card rounded-lg px-3 py-2.5">
        <div>
          <p className="text-sm font-medium">{selected.name}</p>
          <p className="text-xs text-muted-foreground capitalize">
            {selected.muscleGroup.toLowerCase()}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange("");
            setSearch("");
          }}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search exercises..."
        className={cn(goalInputClass, "placeholder:text-muted-foreground")}
      />
      <div className="max-h-40 overflow-y-auto rounded-lg divide-y divide-white/[0.04] border border-border">
        {results.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => onChange(ex.id)}
            className="w-full flex items-center justify-between px-3 py-2 hover:bg-white/[0.04] text-left"
          >
            <span className="text-sm">{ex.name}</span>
            <span className="text-xs text-muted-foreground capitalize">
              {ex.muscleGroup.toLowerCase()}
            </span>
          </button>
        ))}
        {results.length === 0 && (
          <p className="px-3 py-3 text-sm text-muted-foreground">No exercises found</p>
        )}
      </div>
    </div>
  );
}

export function MeasurementChooser({
  categories,
  value,
  onChange,
}: {
  categories: MeasurementCategory[];
  value: string;
  onChange: (measurementKey: string) => void;
}) {
  return (
    <div className="divide-y divide-white/[0.04] border border-border rounded-lg">
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => onChange(cat.key)}
          className={cn(
            "w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors",
            value === cat.key ? "bg-primary/10 text-primary" : "hover:bg-white/[0.04]",
          )}
        >
          <span className="text-sm">{cat.label}</span>
          <span className="text-xs text-muted-foreground">{cat.unit}</span>
        </button>
      ))}
      {categories.length === 0 && (
        <p className="px-3 py-3 text-sm text-muted-foreground">
          Pick what to track in the Body tab first.
        </p>
      )}
    </div>
  );
}
