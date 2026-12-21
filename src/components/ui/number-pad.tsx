"use client";

import { ChevronDown, Delete } from "lucide-react";
import { cn } from "@/lib/utils";

export type PadLimits = {
  allowDecimal: boolean;
  /** Most digits before the decimal point. */
  maxDigits: number;
  /** Most digits after it. */
  maxDecimals?: number;
};

/**
 * The text after pressing `key` ("0"–"9", "." or "back"), or null when the key
 * does nothing. `fresh` means the next digit replaces the text instead of
 * appending, and backspace clears it, like a selected input.
 */
export function applyPadKey(
  current: string,
  fresh: boolean,
  key: string,
  { allowDecimal, maxDigits, maxDecimals = 2 }: PadLimits,
): string | null {
  if (key === "back") return fresh ? "" : current.slice(0, -1);

  const text = fresh ? "" : current;
  const [whole, fraction] = text.split(".");

  if (key === ".") {
    if (!allowDecimal) return null;
    // On a fresh value "." extends the current whole number (135 -> 135.)
    // rather than replacing it with "0.".
    if (fresh) return (current.split(".")[0] || "0") + ".";
    if (fraction !== undefined) return null;
    return (text || "0") + ".";
  }
  if (fraction !== undefined) {
    return fraction.length < maxDecimals ? text + key : null;
  }
  if (whole === "0") return key;
  return whole.length < maxDigits ? text + key : null;
}

const KEY_CLASS =
  "flex h-12 items-center justify-center rounded-xl bg-white/[0.05] tabular-nums text-xl font-bold text-foreground transition-colors active:bg-white/[0.12] disabled:opacity-30";

/**
 * A number being entered with the pad: highlighted whole while `fresh`, since
 * the next digit replaces it, and with a caret after it once typing starts.
 */
export function PadValue({ text, active, fresh }: { text: string; active: boolean; fresh: boolean }) {
  const highlighted = active && fresh && text !== "";
  return (
    <>
      {text ? (
        <span className={cn(highlighted && "rounded-sm bg-primary/30 px-1 text-foreground")}>{text}</span>
      ) : (
        <span className="text-muted-foreground">0</span>
      )}
      {active && !highlighted && (
        <span aria-hidden className="ml-0.5 h-[1em] w-0.5 animate-pulse bg-primary" />
      )}
    </>
  );
}

/** An in-sheet number pad, so the phone's keyboard never covers the sheet. */
export function NumberPad({
  allowDecimal,
  onKey,
  onDone,
}: {
  allowDecimal: boolean;
  onKey: (key: string) => void;
  onDone: () => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {["1", "2", "3"].map((k) => (
        <button key={k} type="button" className={KEY_CLASS} onClick={() => onKey(k)}>
          {k}
        </button>
      ))}
      <button
        type="button"
        aria-label="Backspace"
        className={cn(KEY_CLASS, "row-span-2 h-auto")}
        onClick={() => onKey("back")}
      >
        <Delete className="h-5 w-5" />
      </button>
      {["4", "5", "6", "7", "8", "9"].map((k) => (
        <button key={k} type="button" className={KEY_CLASS} onClick={() => onKey(k)}>
          {k}
        </button>
      ))}
      <button
        type="button"
        aria-label="Hide number pad"
        className={cn(KEY_CLASS, "row-span-2 h-auto text-primary")}
        onClick={onDone}
      >
        <ChevronDown className="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="Decimal point"
        className={KEY_CLASS}
        disabled={!allowDecimal}
        onClick={() => onKey(".")}
      >
        .
      </button>
      <button
        type="button"
        className={cn(KEY_CLASS, "col-span-2")}
        onClick={() => onKey("0")}
      >
        0
      </button>
    </div>
  );
}
