import { describe, it, expect } from "vitest";
import { pickWork, rainColumns, postMeta, portugalMap, inPortugal, coordLabel } from "@/lib/home";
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
  it("takes the month names and the minutes word from the CMS", () => {
    expect(postMeta("2026-11-08", 8, "Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez", "mins")).toBe("Nov · 8 mins");
  });
});

describe("portugalMap", () => {
  it("has dots and puts Porto north of Lisbon", () => {
    const m = portugalMap();
    expect(m.dots.length).toBeGreaterThan(100);
    expect(m.project(41.1579, -8.6291).y).toBeLessThan(m.lisbon.y);
  });
  it("places a pin by latitude and longitude", () => {
    const m = portugalMap();
    const north = m.project(42, -8);
    const south = m.project(37, -8);
    expect(north.y).toBeLessThan(south.y);
    expect(m.project(40, -9).x).toBeLessThan(m.project(40, -7).x);
  });
});

describe("inPortugal", () => {
  it("is true only inside the bounding box", () => {
    expect(inPortugal(41.1579, -8.6291)).toBe(true);
    expect(inPortugal(51.5, -0.12)).toBe(false);
    expect(inPortugal(41, 2)).toBe(false);
    expect(inPortugal(null, -8)).toBe(false);
  });
  it("formats coordinates", () => {
    expect(coordLabel(41.1579, -8.6291)).toBe("41.1579°N · 8.6291°W");
    expect(coordLabel(-33.9, 18.4, 2)).toBe("33.90°S · 18.40°E");
    expect(coordLabel(41.1579, -8.6291, 2, " ", { n: "N", s: "S", e: "L", w: "O" })).toBe("41.16°N 8.63°O");
  });
});
