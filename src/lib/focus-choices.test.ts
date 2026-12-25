import { describe, expect, it } from "vitest";
import { VALIDATION } from "@/constants";
import { FOCUS_CHOICES, formatFocus, parseFocus, toggleAim } from "./focus-choices";

describe("parseFocus and formatFocus", () => {
  it("keep the aims in order and apart from the note", () => {
    const focus = { aims: ["Lose fat", "Build muscle"] as const, note: "Mostly upper body.\nShort sessions." };
    const text = formatFocus({ ...focus, aims: [...focus.aims] });
    expect(text).toBe("Lose fat\nBuild muscle\nMostly upper body.\nShort sessions.");
    expect(parseFocus(text)).toEqual(focus);
  });

  it("read a focus written before there were aims as a note", () => {
    expect(parseFocus("Build muscle, mostly upper body")).toEqual({ aims: [], note: "Build muscle, mostly upper body" });
  });

  it("treat nothing picked and a blank note as no focus", () => {
    expect(parseFocus(null)).toEqual({ aims: [], note: "" });
    expect(formatFocus({ aims: [], note: "  \n" })).toBeNull();
  });

  it("fit every aim and the longest note in what can be saved", () => {
    const text = formatFocus({ aims: [...FOCUS_CHOICES], note: "a".repeat(VALIDATION.FOCUS_NOTE_MAX_LENGTH) });
    expect(text!.length).toBeLessThanOrEqual(VALIDATION.FOCUS_MAX_LENGTH);
  });
});

describe("toggleAim", () => {
  it("adds an aim last, and moves the others up when one is taken out", () => {
    expect(toggleAim(["Lose fat"], "Build muscle")).toEqual(["Lose fat", "Build muscle"]);
    expect(toggleAim(["Lose fat", "Build muscle"], "Lose fat")).toEqual(["Build muscle"]);
  });
});
