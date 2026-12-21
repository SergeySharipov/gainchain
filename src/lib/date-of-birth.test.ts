import { describe, expect, it } from "vitest";
import { ageOn, dateOfBirthToSave, isAllowedDateOfBirth, latestDateOfBirth } from "./date-of-birth";

const today = "2026-12-15";

describe("ageOn", () => {
  it("counts a year only once the birthday has passed", () => {
    expect(ageOn("1994-12-16", today)).toBe(31);
    expect(ageOn("1994-12-15", today)).toBe(32);
    expect(ageOn("1994-06-01", today)).toBe(32);
  });
});

describe("isAllowedDateOfBirth", () => {
  it("allows ages 18 to 120 by exact date", () => {
    expect(isAllowedDateOfBirth("2008-12-15", today)).toBe(true);
    expect(isAllowedDateOfBirth("2008-12-16", today)).toBe(false);
    expect(isAllowedDateOfBirth("1906-01-01", today)).toBe(true);
    expect(isAllowedDateOfBirth("1905-12-14", today)).toBe(false);
  });

  it("rejects anything that isn't a real YYYY-MM-DD day", () => {
    expect(isAllowedDateOfBirth("1994-02-30", today)).toBe(false);
    expect(isAllowedDateOfBirth("1994-06-01T00:00:00.000Z", today)).toBe(false);
    expect(isAllowedDateOfBirth(null, today)).toBe(false);
  });
});

describe("latestDateOfBirth", () => {
  it("is the 18th birthday falling today", () => {
    expect(latestDateOfBirth(today)).toBe("2008-12-15");
  });
});

describe("dateOfBirthToSave", () => {
  it("saves a new allowed date", () => {
    expect(dateOfBirthToSave("1994-06-01", false, null, today)).toBe("1994-06-01");
    expect(dateOfBirthToSave("1994-12-01", false, "1994-06-01", today)).toBe("1994-12-01");
  });

  it("saves nothing for an unchanged or out-of-range date", () => {
    expect(dateOfBirthToSave("1994-06-01", false, "1994-06-01", today)).toBeUndefined();
    expect(dateOfBirthToSave("0019-06-01", false, "1994-06-01", today)).toBeUndefined();
  });

  it("clears only a deliberately emptied field, not a half-typed one", () => {
    expect(dateOfBirthToSave("", false, "1994-06-01", today)).toBeNull();
    expect(dateOfBirthToSave("", true, "1994-06-01", today)).toBeUndefined();
    expect(dateOfBirthToSave("", false, null, today)).toBeUndefined();
  });
});
