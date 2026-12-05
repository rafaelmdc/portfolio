import { describe, it, expect } from "vitest";
import { toAscii, gridRows, initials } from "@/lib/ascii";

describe("toAscii", () => {
  it("maps black to the first ramp char and white to the last", () => {
    expect(toAscii(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1)).toBe(" @");
  });
  it("returns h lines of w chars", () => {
    expect(toAscii(new Uint8ClampedArray(4 * 6).fill(255), 3, 2).split("\n")).toEqual(["@@@", "@@@"]);
  });
  it("honours a custom ramp", () => {
    expect(toAscii(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1, "ab")).toBe("ab");
  });
});

describe("gridRows", () => {
  it("halves the aspect ratio because characters are twice as tall as wide", () => {
    expect(gridRows(72, 1600, 900)).toBe(Math.round(72 * (900 / 1600) * 0.5));
    expect(gridRows(72, 100, 100)).toBe(36);
  });
  it("never returns less than 1", () => {
    expect(gridRows(4, 1000, 10)).toBe(1);
  });
});

describe("guards", () => {
  it("toAscii returns an empty string for bad sizes or short data", () => {
    expect(toAscii(new Uint8ClampedArray(8), 0, 1)).toBe("");
    expect(toAscii(new Uint8ClampedArray(8), 2, -1)).toBe("");
    expect(toAscii(new Uint8ClampedArray(4), 2, 1)).toBe("");
  });
  it("gridRows returns 1 for non-positive sizes", () => {
    expect(gridRows(72, 0, 100)).toBe(1);
    expect(gridRows(72, 100, 0)).toBe(1);
  });
});

describe("initials", () => {
  it("keeps accented letters", () => {
    expect(initials("Ágata Silva")).toBe("ÁS");
    expect(initials("ana-maria ó conceição")).toBe("AMÓ");
  });
  it("treats a decomposed accent as part of its letter (NFC first)", () => {
    // "A" + combining acute, as macOS file names and some CMS input produce it.
    expect(initials("A\u0301gata Silva")).toBe("\u00C1S");
    expect(initials("e\u0301mile")).toBe("\u00C9");
  });
  it("falls back to ?", () => expect(initials("--")).toBe("?"));
});
