import { describe, it, expect } from "vitest";
import { scrollFor } from "@/lib/minimap";

// bars from y=100 to y=300, frame is 22% of them, page scrolls 1000px
const at = (y: number, max = 1000) => scrollFor(y, 100, 200, 0.22, max);

describe("scrollFor", () => {
  it("maps the top of the bars to the top of the page", () => {
    expect(at(100)).toBe(0);
    expect(at(50)).toBe(0); // above the bars clamps
  });
  it("maps the bottom of the bars to the end of the page", () => {
    expect(at(300)).toBe(1000);
    expect(at(400)).toBe(1000); // below clamps
  });
  it("centres the frame on the pointer", () => {
    expect(at(200)).toBeCloseTo(500);
  });
  it("does nothing on a page that does not scroll", () => {
    expect(at(200, 0)).toBe(0);
  });
});
