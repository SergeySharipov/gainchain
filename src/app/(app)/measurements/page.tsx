"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Plus, Pencil, Trash2 } from "lucide-react";
import {
  useMeasurements,
  useMeasurementCategories,
  useDeleteMeasurement,
  useDeleteCategory,
} from "@/hooks/use-measurements";
import type {
  MeasurementCategory,
  MeasurementPoint,
} from "@/hooks/use-measurements";
import { Skeleton } from "@/components/ui/skeleton";
import { MeasurementEntrySheet } from "@/components/measurements/measurement-entry-sheet";
import { MeasurementCategorySheet } from "@/components/measurements/measurement-category-sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getMeasurementCategoryColor } from "@/lib/colors";

const MeasurementChart = dynamic(
  () => import("@/components/measurements/measurement-chart"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[140px] w-full bg-white/[0.05]" />,
  },
);

export default function MeasurementsPage() {
  const { data: measurements, isLoading: measurementsLoading } =
    useMeasurements();
  const {
    data: categories,
    isLoading: categoriesLoading,
    isError: categoriesError,
    error: categoriesErrorValue,
  } = useMeasurementCategories();
  const deleteEntry = useDeleteMeasurement();
  const deleteCategory = useDeleteCategory();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");

  const [entrySheet, setEntrySheet] = useState<{
    open: boolean;
    category: MeasurementCategory | null;
    editEntry: MeasurementPoint | null;
  }>({ open: false, category: null, editEntry: null });

  const [categorySheet, setCategorySheet] = useState<{
    open: boolean;
    editCategory: MeasurementCategory | null;
  }>({ open: false, editCategory: null });

  const isLoading = measurementsLoading || categoriesLoading;
  const categoriesWithColor = (categories ?? []).map((category, index) => ({
    ...category,
    color: getMeasurementCategoryColor(index),
  }));
  const selectedCategory =
    categoriesWithColor.find((category) => category.id === selectedCategoryId) ??
    categoriesWithColor[0] ??
    null;

  function openAddEntry(category: MeasurementCategory) {
    setEntrySheet({ open: true, category, editEntry: null });
  }

  function openEditEntry(
    category: MeasurementCategory,
    entry: MeasurementPoint,
  ) {
    setEntrySheet({ open: true, category, editEntry: entry });
  }

  function openEditCategory(category: MeasurementCategory) {
    setCategorySheet({ open: true, editCategory: category });
  }

  function handleCategoryChange(value: string | null) {
    setSelectedCategoryId(value ?? "");
  }

  return (
    <div className="p-4 space-y-5 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Body Measurements</h1>
        <button
          type="button"
          onClick={() => setCategorySheet({ open: true, editCategory: null })}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground bg-white/[0.06] px-3 py-1.5 rounded-lg"
        >
          <Plus className="h-3.5 w-3.5" />
          New category
        </button>
      </div>

      {isLoading ? (
        Array.from({ length: 4 }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-48 w-full bg-white/[0.05] rounded-xl"
          />
        ))
      ) : categoriesError ? (
        <div className="glass rounded-xl p-6 text-sm text-red-300">
          Failed to load categories: {categoriesErrorValue.message}
        </div>
      ) : !selectedCategory ? (
        <div className="glass rounded-xl p-6 text-sm text-muted-foreground">
          Create a category to start logging body measurements.
        </div>
      ) : (
        (() => {
          const category = selectedCategory;
          const points = measurements?.[category.key] ?? [];
          const sorted = [...points].sort((a, b) =>
            a.date.localeCompare(b.date),
          );
          const latest = sorted.at(-1);
          const first = sorted[0];
          const delta =
            latest && first && latest !== first
              ? +(latest.value - first.value).toFixed(1)
              : null;

          return (
            <div key={category.id} className="glass rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className="block min-h-2.5 min-w-2.5 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  <Select
                    value={category.id}
                    onValueChange={handleCategoryChange}
                  >
                    <SelectTrigger className="h-auto min-h-0 w-full max-w-full border-white/[0.08] bg-white/[0.04] px-3 py-2 text-sm font-semibold text-foreground hover:bg-white/[0.06]">
                      <SelectValue>{category.label}</SelectValue>
                    </SelectTrigger>
                    <SelectContent
                      side="bottom"
                      className="border border-white/[0.08] bg-navy-light"
                    >
                      {categoriesWithColor.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  {latest && (
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className="font-mono text-xl font-bold"
                        style={{ color: category.color }}
                      >
                        {latest.value}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {category.unit}
                      </span>
                      {delta !== null && (
                        <span
                          className={`text-xs font-mono ${delta < 0 ? "text-green-400" : delta > 0 ? "text-red-400" : "text-muted-foreground"}`}
                        >
                          {delta > 0 ? "+" : ""}
                          {delta}
                        </span>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditCategory(category)}
                    className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddEntry(category)}
                    className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {sorted.length >= 2 ? (
                <MeasurementChart
                  data={sorted}
                  color={category.color}
                  gradientId={`grad-${category.key}`}
                />
              ) : sorted.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openAddEntry(category)}
                  className="flex items-center justify-center h-[80px] w-full text-sm text-muted-foreground border border-dashed border-white/[0.08] rounded-lg hover:border-white/20 hover:text-foreground transition-colors"
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Log first entry
                </button>
              ) : (
                <div className="flex items-center justify-center h-[60px] text-xs text-muted-foreground">
                  Log one more entry to see chart
                </div>
              )}

              {sorted.length > 0 && (
                <div className="space-y-0 divide-y divide-white/[0.05]">
                  {[...sorted].reverse().map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between py-2"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground w-20">
                          {new Date(entry.date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <span className="font-mono text-sm font-medium">
                          {entry.value}
                          <span className="text-xs text-muted-foreground ml-1">
                            {entry.unit}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditEntry(category, entry)}
                          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEntry.mutate(entry.id)}
                          className="p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-400/10"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sorted.length === 0 && (
                <button
                  type="button"
                  onClick={() => deleteCategory.mutate(category.id)}
                  className="text-xs text-red-400/60 hover:text-red-400 w-full text-center py-1"
                >
                  Delete category
                </button>
              )}
            </div>
          );
        })()
      )}

      <MeasurementEntrySheet
        open={entrySheet.open}
        onOpenChange={(open) => setEntrySheet((s) => ({ ...s, open }))}
        categoryKey={entrySheet.category?.key ?? ""}
        categoryLabel={entrySheet.category?.label ?? ""}
        unit={entrySheet.category?.unit ?? ""}
        editEntry={entrySheet.editEntry}
      />

      <MeasurementCategorySheet
        key={`${categorySheet.open}-${categorySheet.editCategory?.id ?? "new"}`}
        open={categorySheet.open}
        onOpenChange={(open) => setCategorySheet((s) => ({ ...s, open }))}
        editCategory={categorySheet.editCategory}
      />
    </div>
  );
}
