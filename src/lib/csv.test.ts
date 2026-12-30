import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

const line = (...cells: (string | number | null)[]) => toCsv([], [cells]).split("\r\n")[1];

describe("toCsv", () => {
  it("starts with a byte-order mark and ends every line", () => {
    expect(toCsv(["A", "B"], [["x", 1]])).toBe("\uFEFFA,B\r\nx,1\r\n");
  });

  it("leaves an unknown value empty but keeps a zero", () => {
    expect(line("a", null, 0)).toBe("a,,0");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(line("a,b", 'say "hi"', "x\ny")).toBe('"a,b","say ""hi""","x\ny"');
  });

  it("keeps text from running as a formula, but not negative numbers", () => {
    expect(line("=1+1", "@x", -5)).toBe("'=1+1,'@x,-5");
  });
});
