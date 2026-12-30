"use client";

import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetchBlob } from "@/lib/api-client";
import { localDateString } from "@/lib/date";

function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari can still be reading the file just after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function ExportButton({ data, label }: { data: "workouts" | "measurements"; label: string }) {
  const exportCsv = useMutation({
    mutationFn: () => apiFetchBlob(`/api/export/${data}`),
    meta: { errorMessage: "Couldn't export your data. Check your connection and try again." },
    onSuccess: (blob) => saveFile(blob, `gainchain-${data}-${localDateString()}.csv`),
  });

  return (
    <Button
      type="button"
      variant="secondary"
      className="h-11"
      aria-label={`Export ${data} as CSV`}
      pending={exportCsv.isPending}
      onClick={() => exportCsv.mutate()}
    >
      {!exportCsv.isPending && <Download className="h-4 w-4" />}
      {label}
    </Button>
  );
}

/** Downloads what the user logged as CSV files. */
export function ExportDataCard() {
  return (
    <div className="bg-card rounded-xl p-5 space-y-4">
      <div>
        <h3 className="font-semibold text-sm">Export data</h3>
        <p className="text-xs text-muted-foreground">
          Download every completed set or body measurement as a CSV file for Excel, Numbers or Google
          Sheets.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <ExportButton data="workouts" label="Workouts" />
        <ExportButton data="measurements" label="Measurements" />
      </div>
    </div>
  );
}
