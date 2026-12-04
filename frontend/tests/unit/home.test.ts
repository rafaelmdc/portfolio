import { describe, it, expect } from "vitest";
import { pickWork, rainColumns, postMeta, portugalMap } from "@/lib/home";
import type { ProjectListItem } from "@/lib/types";

const p = (id: number, date: string | null, flagship = false) =>
  ({ id, title: `p${id}`, date, flagship, meta: { slug: `p${id}` }, tag_names: [] }) as unknown as ProjectListItem;

describe("pickWork", () => {
  it("takes the newest flagged project as flagship, then the next two by date", () => {
    const w = pickWork([p(1, "2024-01-01"), p(2, "2026-01-01"), p(3, "2025-01-01", true), p(4, "2025-06-01", true), p(5, null)]);
    expect(w.flagship?.id).toBe(4);
    expect(w.featured.map((x) => x.id)).toEqual([2, 3]);
    expect(w.rest.map((x) => x.id)).toEqual([1, 5]);
  });
  it("falls back to the newest project when none is flagged", () => {
    const w = pickWork([p(1, "2024-01-01"), p(2, "2026-01-01"), p(5, null)]);
    expect(w.flagship?.id).toBe(2);
    expect(w.featured.map((x) => x.id)).toEqual([1, 5]);
  });
  it("is empty without projects", () => {
    expect(pickWork([])).toEqual({ flagship: null, featured: [], rest: [] });
  });
  it("caps the rest list", () => {
    const many = Array.from({ length: 12 }, (_, i) => p(i, `20${10 + i}-01-01`));
    expect(pickWork(many).rest).toHaveLength(5);
  });
});

describe("rainColumns", () => {
  it("is deterministic: 34 columns of 160 nucleotides (80, doubled)", () => {
    const a = rainColumns();
    expect(a).toEqual(rainColumns());
    expect(a).toHaveLength(34);
    for (const c of a) {
      expect(c.t).toMatch(/^[ACGT]{160}$/);
      expect(c.t.slice(0, 80)).toBe(c.t.slice(80));
    }
  });
});

describe("postMeta", () => {
  it("is month and reading time", () => {
    expect(postMeta("2026-11-08", 8)).toBe("Nov · 8 min");
    expect(postMeta("2026-11-08", null)).toBe("Nov");
  });
});

describe("portugalMap", () => {
  it("has dots and puts Porto north of Lisbon", () => {
    const m = portugalMap();
    expect(m.dots.length).toBeGreaterThan(100);
    expect(m.porto.y).toBeLessThan(m.lisbon.y);
  });
});
