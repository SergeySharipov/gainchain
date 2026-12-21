import { describe, expect, it } from "vitest";
import { applyPadKey } from "./number-pad";

const decimal = { allowDecimal: true, maxDigits: 4 };
const whole = { allowDecimal: false, maxDigits: 3 };

describe("applyPadKey", () => {
  it("replaces a fresh value and appends otherwise", () => {
    expect(applyPadKey("135", true, "4", decimal)).toBe("4");
    expect(applyPadKey("13", false, "5", decimal)).toBe("135");
  });

  it("keeps the whole number when . is pressed on a fresh value", () => {
    expect(applyPadKey("135", true, ".", decimal)).toBe("135.");
    expect(applyPadKey("", true, ".", decimal)).toBe("0.");
  });

  it("refuses . when decimals are off or already typed", () => {
    expect(applyPadKey("10", false, ".", whole)).toBeNull();
    expect(applyPadKey("1.5", false, ".", decimal)).toBeNull();
  });

  it("caps whole digits and decimals", () => {
    expect(applyPadKey("999", false, "1", whole)).toBeNull();
    expect(applyPadKey("1.25", false, "1", decimal)).toBeNull();
  });

  it("replaces a lone zero and backspaces", () => {
    expect(applyPadKey("0", false, "7", decimal)).toBe("7");
    expect(applyPadKey("12.5", false, "back", decimal)).toBe("12.");
  });

  it("clears a fresh value on backspace", () => {
    expect(applyPadKey("135", true, "back", decimal)).toBe("");
  });
});
