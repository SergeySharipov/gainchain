"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useDeleteCategory, type MeasurementCategory } from "@/hooks/use-measurements";

/** Removes a category with its entries and goals, once the user has confirmed. */
export function DeleteCategory({
  category,
  onDeleted,
}: {
  category: MeasurementCategory;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const deleteCategory = useDeleteCategory();
  const busy = deleteCategory.isPending;

  if (!confirming) {
    return (
      <Button
        variant="ghost"
        className="w-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setConfirming(true)}
      >
        Remove category
      </Button>
    );
  }

  return (
    <div role="group" aria-label="Confirm removal" className="space-y-3 border-t border-white/[0.08] pt-4">
      <p role="alert" className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">Remove {category.label}?</span> This also
        deletes every entry and goal in it. It can&apos;t be undone.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-11" disabled={busy} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          className="h-11"
          disabled={busy}
          onClick={() => deleteCategory.mutate(category.id, { onSuccess: onDeleted })}
        >
          {busy ? "Removing…" : "Remove"}
        </Button>
      </div>
    </div>
  );
}
