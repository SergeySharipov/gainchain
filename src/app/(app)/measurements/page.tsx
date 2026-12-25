"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Plus, Pencil, Trash2, List } from "lucide-react";
import {
  useMeasurements,
  useMeasurementCategories,
  useDeleteMeasurement,
} from "@/hooks/use-measurements";
import type {
  MeasurementCategory,
  MeasurementPoint,
} from "@/hooks/use-measurements";
import { useDelayedDelete } from "@/hooks/use-delayed-delete";
import { useGoals } from "@/hooks/use-goals";
import { LoadError, loadFailed } from "@/components/layout/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { MeasurementEntrySheet } from "@/components/measurements/measurement-entry-sheet";
import { MeasurementCategorySheet } from "@/components/measurements/measurement-category-sheet";
import { MeasurementPicker } from "@/components/measurements/measurement-picker";
import { MeasurementGoalLine } from "@/components/measurements/measurement-goal-line";
import { UndoToast } from "@/components/workout/undo-toast";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getMeasurementCategoryColor } from "@/lib/colors";
import { formatDateOnly } from "@/lib/date";

const MeasurementChart = dynamic(
  () => import("@/components/measurements/measurement-chart"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[140px] w-full" />,
  },
);

export default function MeasurementsPage() {
  const measurementsQuery = useMeasurements();
  const categoriesQuery = useMeasurementCategories();
  const { data: measurements } = measurementsQuery;
  const { data: categories } = categoriesQuery;
  const { mutate: removeEntry } = useDeleteMeasurement();
  const deletion = useDelayedDelete(removeEntry, "pending-measurement-delete");
  const { data: goals } = useGoals();

  const [entrySheet, setEntrySheet] = useState<{
    open: boolean;
    category: MeasurementCategory | null;
    editEntry: MeasurementPoint | null;
  }>({ open: false, category: null, editEntry: null });

  const [categorySheet, setCategorySheet] = useState<{
    open: boolean;
    editCategory: MeasurementCategory | null;
  }>({ open: false, editCategory: null });

  const [entriesDialog, setEntriesDialog] = useState<{
    open: boolean;
    category: (MeasurementCategory & { color: string }) | null;
  }>({ open: false, category: null });

  // Categories without their entries would read as "nothing logged yet".
  const failed = [measurementsQuery, categoriesQuery].filter(loadFailed);
  const isLoading = !measurements || !categories;
  const categoriesWithColor = (categories ?? []).map((category, index) => ({
    ...category,
    color: getMeasurementCategoryColor(index),
  }));

  function openAddEntry(category: MeasurementCategory) {
    // Logging onto the deleted entry's day reuses its record, so a delete still
    // waiting for Undo would take the new value with it. Sent now, it goes first.
    deletion.commit();
    setEntrySheet({ open: true, category, editEntry: null });
  }

  function openEditEntry(category: MeasurementCategory, entry: MeasurementPoint) {
    // The entry may be moved onto the deleted one's day, which must be free by then.
    deletion.commit();
    setEntrySheet({ open: true, category, editEntry: entry });
  }

  function openEditCategory(category: MeasurementCategory) {
    setCategorySheet({ open: true, editCategory: category });
  }

  function openEntriesDialog(category: MeasurementCategory & { color: string }) {
    setEntriesDialog({ open: true, category });
  }

  /** A category's entries, without one whose delete can still be undone. */
  const entriesOf = (key: string) =>
    (measurements?.[key] ?? []).filter((entry) => !deletion.hiddenIds.has(entry.id));

  const dialogCategory = entriesDialog.category;
  const dialogEntries = dialogCategory
    ? entriesOf(dialogCategory.key).sort((a, b) =>
        b.date.localeCompare(a.date),
      )
    : [];

  const undoToast = (className: string) =>
    deletion.pendingId && (
      <UndoToast
        key={deletion.pendingId}
        message="Entry deleted"
        onUndo={deletion.undo}
        onDismiss={deletion.commit}
        className={className}
      />
    );

  return (
    <div className="p-4 space-y-4">
      <header className="page-bar -mx-4 -mt-4 px-4 pt-5 pb-3 flex h-9 box-content items-center justify-between">
        <h1 className="text-lg font-bold leading-tight">Body</h1>
        {categoriesWithColor.length > 0 && (
          <button
            type="button"
            onClick={() => setCategorySheet({ open: true, editCategory: null })}
            className="flex h-9 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground active:bg-white/15"
          >
            <Plus className="h-3.5 w-3.5" />
            New category
          </button>
        )}
      </header>

      {failed.length > 0 ? (
        <LoadError
          title="Couldn't load your measurements"
          onRetry={() => failed.forEach((query) => query.refetch())}
        />
      ) : isLoading ? (
        <div role="status" aria-label="Loading measurements" className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-card rounded-xl p-4 space-y-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-10 w-28" />
              <Skeleton className="h-[140px] w-full" />
              <Skeleton className="h-4 w-44" />
            </div>
          ))}
        </div>
      ) : categoriesWithColor.length === 0 ? (
        // Weight can't be removed, so an empty list means the user hasn't picked yet.
        <MeasurementPicker />
      ) : (
        categoriesWithColor.map((category) => {
          const points = entriesOf(category.key);
          const sorted = [...points].sort((a, b) =>
            a.date.localeCompare(b.date),
          );
          const latest = sorted.at(-1);
          const prev = sorted.at(-2);
          const delta =
            latest && prev ? +(latest.value - prev.value).toFixed(1) : null;
          const lastDate = latest
            ? formatDateOnly(latest.date, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : null;

          return (
            <div key={category.id} className="bg-card rounded-xl p-4 space-y-3">
              {/* Header row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="block h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: category.color }}
                  />
                  <span className="font-semibold text-sm">{category.label}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${category.label}`}
                    onClick={() => openEditCategory(category)}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Add ${category.label} entry`}
                    onClick={() => openAddEntry(category)}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Latest value */}
              {latest && (
                <div className="flex items-baseline gap-2">
                  <span
                    className="tabular-nums text-4xl font-bold tracking-tight"
                  >
                    {latest.value}
                  </span>
                  <span className="text-sm text-muted-foreground">{category.unit}</span>
                  {delta !== null && (
                    <span
                      className={`text-sm tabular-nums ${
                        delta === 0 || category.gainDirection === "neutral"
                          ? "text-muted-foreground"
                          : category.gainDirection === "good"
                          ? delta > 0 ? "text-success" : "text-destructive"
                          : delta > 0 ? "text-destructive" : "text-success"
                      }`}
                    >
                      {delta > 0 ? "+" : ""}
                      {delta}
                    </span>
                  )}
                </div>
              )}

              {/* Goals set on this measurement */}
              {goals
                ?.filter((g) => g.type === "MEASUREMENT" && g.measurementKey === category.key)
                .map((g) => <MeasurementGoalLine key={g.id} goal={g} />)}

              {/* Chart */}
              {sorted.length >= 2 ? (
                <MeasurementChart
                  data={sorted}
                  color={category.color}
                />
              ) : sorted.length === 0 ? (
                <button
                  type="button"
                  onClick={() => openAddEntry(category)}
                  className="flex items-center justify-center h-[72px] w-full text-sm text-muted-foreground border border-dashed border-white/[0.08] rounded-lg hover:border-white/20 hover:text-foreground transition-colors"
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Log first entry
                </button>
              ) : (
                <div className="flex items-center justify-center h-[48px] text-xs text-muted-foreground">
                  Log one more entry to see chart
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between">
                {lastDate ? (
                  <span className="text-xs text-muted-foreground">
                    Last recorded: {lastDate} · {sorted.length}{" "}
                    {sorted.length === 1 ? "entry" : "entries"}
                  </span>
                ) : (
                  <span />
                )}
                {sorted.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openEntriesDialog(category)}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <List className="h-3.5 w-3.5" />
                    View all
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}

      {/* Entries sheet */}
      <Sheet
        open={entriesDialog.open}
        onOpenChange={(open) => setEntriesDialog((s) => ({ ...s, open }))}
      >
        <SheetContent
          side="bottom"
          className="pb-safe max-h-[80vh] flex flex-col overflow-hidden"
        >
          <SheetHeader>
            <SheetTitle>{dialogCategory?.label} entries</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto flex-1 divide-y divide-white/[0.05] px-4">
            {dialogEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-24">
                    {formatDateOnly(entry.date, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                  <span className="tabular-nums text-sm font-medium">
                    {entry.value}
                    <span className="text-xs text-muted-foreground ml-1">
                      {entry.unit}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit entry from ${formatDateOnly(entry.date, { month: "short", day: "numeric" })}`}
                    onClick={() => {
                      setEntriesDialog((s) => ({ ...s, open: false }));
                      if (dialogCategory) openEditEntry(dialogCategory, entry);
                    }}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete entry from ${formatDateOnly(entry.date, { month: "short", day: "numeric" })}`}
                    onClick={() => deletion.start(entry.id)}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            {dialogEntries.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No entries yet.
              </div>
            )}
          </div>
          {/* The page's own toast would be under this sheet. */}
          {entriesDialog.open && undoToast("static shrink-0 px-4 pt-2")}
          {dialogCategory && (
            <div className="px-4 pb-4">
              <button
                type="button"
                onClick={() => {
                  setEntriesDialog((s) => ({ ...s, open: false }));
                  if (dialogCategory) openAddEntry(dialogCategory);
                }}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground w-full justify-center py-2"
              >
                <Plus className="h-4 w-4" />
                Add entry
              </button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {!entriesDialog.open &&
        undoToast("bottom-[calc(5.25rem+env(safe-area-inset-bottom))]")}

      <MeasurementEntrySheet
        open={entrySheet.open}
        onOpenChange={(open) => setEntrySheet((s) => ({ ...s, open }))}
        categoryKey={entrySheet.category?.key ?? ""}
        categoryLabel={entrySheet.category?.label ?? ""}
        unit={entrySheet.category?.unit ?? ""}
        entries={entriesOf(entrySheet.category?.key ?? "")}
        editEntry={entrySheet.editEntry}
      />

      <MeasurementCategorySheet
        key={`${categorySheet.open}-${categorySheet.editCategory?.id ?? "new"}`}
        open={categorySheet.open}
        onOpenChange={(open) => setCategorySheet((s) => ({ ...s, open }))}
        editCategory={categorySheet.editCategory}
        categories={categories ?? []}
      />
    </div>
  );
}
