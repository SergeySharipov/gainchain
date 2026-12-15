import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dismissToast, getToasts, showErrorToast, showSuccessToast } from "./toast";

describe("showErrorToast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    getToasts().forEach((t) => dismissToast(t.id));
    vi.useRealTimers();
  });

  it("shows the same message once while it is still on screen", () => {
    showErrorToast("Couldn't save the set.");
    showErrorToast("Couldn't save the set.");
    showErrorToast("Couldn't delete the set.");

    expect(getToasts().map((t) => t.message)).toEqual([
      "Couldn't save the set.",
      "Couldn't delete the set.",
    ]);
  });

  it("dismisses itself after five seconds", () => {
    showErrorToast("Couldn't save the set.");

    vi.advanceTimersByTime(4999);
    expect(getToasts()).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(getToasts()).toHaveLength(0);
  });

  it("can show a message again once the first is gone", () => {
    showErrorToast("Couldn't save the set.");
    vi.advanceTimersByTime(5000);
    showErrorToast("Couldn't save the set.");

    expect(getToasts()).toHaveLength(1);
  });
});

describe("showSuccessToast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    getToasts().forEach((t) => dismissToast(t.id));
    vi.useRealTimers();
  });

  it("is a quiet success toast that leaves on its own after 2.5 seconds", () => {
    showSuccessToast("Showed up. That counts.");
    expect(getToasts()).toMatchObject([{ message: "Showed up. That counts.", kind: "success" }]);

    vi.advanceTimersByTime(2500);
    expect(getToasts()).toHaveLength(0);
  });
});
