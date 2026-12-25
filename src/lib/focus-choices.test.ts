import { describe, expect, it } from "vitest";
import { focusRank, toggleFocusChoice } from "./focus-choices";

const MAX = 500;

describe("focusRank", () => {
  it("numbers the choices by their line", () => {
    const text = "Lose fat\nBuild muscle";
    expect(focusRank(text, "Lose fat")).toBe(1);
    expect(focusRank(text, "Build muscle")).toBe(2);
    expect(focusRank(text, "Get stronger")).toBeNull();
  });

  it("counts the user's own lines, but not blank ones", () => {
    expect(focusRank("Protect my knee\n\nBuild muscle", "Build muscle")).toBe(2);
  });

  it("still finds a choice the user added words to", () => {
    expect(focusRank("Build muscle, mostly upper body", "Build muscle")).toBe(1);
  });

  it("ignores the words elsewhere in a line, or as part of a longer word", () => {
    expect(focusRank("I don't want to lose fat", "Lose fat")).toBeNull();
    expect(focusRank("Build muscles", "Build muscle")).toBeNull();
  });
});

describe("toggleFocusChoice", () => {
  it("adds each choice on a line of its own, after what is there", () => {
    expect(toggleFocusChoice("", "Lose fat", MAX)).toBe("Lose fat");
    expect(toggleFocusChoice("Protect my knee\n", "Lose fat", MAX)).toBe("Protect my knee\nLose fat");
  });

  it("takes out a choice, so the ones after it move up", () => {
    const text = toggleFocusChoice("Lose fat\nBuild muscle", "Lose fat", MAX);
    expect(text).toBe("Build muscle");
    expect(focusRank(text!, "Build muscle")).toBe(1);
  });

  it("never removes the user's own words", () => {
    expect(toggleFocusChoice("Build muscle, mostly upper body", "Build muscle", MAX)).toBeNull();
  });

  it("adds nothing past the length limit", () => {
    expect(toggleFocusChoice("a".repeat(495), "Lose fat", MAX)).toBeNull();
  });
});
