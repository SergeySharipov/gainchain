import { describe, expect, it } from "vitest";
import { adjustedRestDuration, parseRestDuration, restDurationChoices } from "./rest-duration";

describe("parseRestDuration", () => {
  it.each([["0", 0], ["90", 90], ["135", 135]])("keeps a saved %s", (saved, sec) => {
    expect(parseRestDuration(saved)).toBe(sec);
  });

  it.each([null, "", "abc", "-15", "5", "90.5", "999999"])("falls back to the default for %j", (saved) => {
    expect(parseRestDuration(saved)).toBe(90);
  });
});

describe("restDurationChoices", () => {
  it("lists the user's own length in order, once", () => {
    expect(restDurationChoices(135)).toEqual([0, 60, 90, 120, 135, 180]);
    expect(restDurationChoices(90)).toEqual([0, 60, 90, 120, 180]);
  });
});

describe("adjustedRestDuration", () => {
  const rest = { duration: 90, total: 90, remainingMs: 60_000 };

  it("carries added and removed time over to the next rests", () => {
    expect(adjustedRestDuration({ ...rest, deltaSec: 15 })).toBe(105);
    expect(adjustedRestDuration({ ...rest, deltaSec: -15 })).toBe(75);
  });

  it("doesn't shorten the next rests when the change ends this one", () => {
    expect(adjustedRestDuration({ ...rest, remainingMs: 10_000, deltaSec: -15 })).toBe(90);
  });

  it("leaves the length alone when the running rest is a different one", () => {
    expect(adjustedRestDuration({ ...rest, total: 15, deltaSec: 15 })).toBe(90);
  });

  it("never goes below 15 seconds", () => {
    expect(adjustedRestDuration({ duration: 15, total: 15, remainingMs: 15_500, deltaSec: -15 })).toBe(15);
  });
});
