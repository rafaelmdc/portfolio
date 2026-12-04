import { describe, it, expect } from "vitest";
import { toAscii, gridRows } from "@/lib/ascii";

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
