import { describe, it, expect } from "vitest";
import { axisTicks, buildTracks, fractionalYear, layoutTracks, spanLabel, type Track } from "@/lib/genome";

const track = (name: Track["name"], features: Track["features"]): Track => ({
  name,
  color: "var(--nC)",
  features,
});
const f = (start: number, end: number | null, label = "x") => ({ label, info: "", start, end });

describe("fractionalYear", () => {
  it("maps an ISO date to year + day-of-year share", () => {
    expect(fractionalYear("2025-04-01")).toBeCloseTo(2025.25, 2);
    expect(fractionalYear("2024-01-01")).toBe(2024);
  });
});

describe("layoutTracks", () => {
  it("present-day entries end at now", () => {
    const r = layoutTracks([track("education", [f(2019, 2020), f(2025, null)])], 2026.92);
    const share = ((2026.92 - 2025) / (2026.92 - 2019)) * 100;
    const w = parseFloat(r.tracks[0].features[1].w);
    expect(w).toBeCloseTo(share, 2);
  });
  it("awards get a visible minimum width", () => {
    const r = layoutTracks([track("awards", [f(2024, 2024)]), track("education", [f(2019, 2020)])], 2026);
    expect(r.tracks[0].features[0].w).toBe("0.6%");
  });
  it("range spans earliest start to now", () => {
    const r = layoutTracks([track("education", [f(2019, 2022)]), track("research", [f(2021, null)])], 2026.5);
    expect(r.from).toBe(2019);
    expect(r.to).toBe(2026.5);
  });
  it("empty track is dropped", () => {
    const r = layoutTracks([track("education", [f(2019, 2020)]), track("awards", [])], 2026);
    expect(r.tracks.map((t) => t.name)).toEqual(["education"]);
  });
  it("overlapping projects get separate lanes", () => {
    const r = layoutTracks(
      [track("projects", [f(2026.3, 2026.9, "c"), f(2025.3, 2026.9, "a"), f(2025.4, 2026.2, "b")])],
      2027,
    );
    const lanes = Object.fromEntries(r.tracks[0].features.map((x) => [x.label, x.lane]));
    expect(lanes).toEqual({ a: 0, b: 1, c: 1 });
  });
  it("touching entries share a lane", () => {
    const r = layoutTracks([track("education", [f(2019, 2022), f(2022, null)])], 2026);
    expect(r.tracks[0].features.map((x) => x.lane)).toEqual([0, 0]);
  });
  it("a feature ending after now stops at 100%", () => {
    const r = layoutTracks([track("education", [f(2019, 2020), f(2025, 2028)])], 2026);
    const x = parseFloat(r.tracks[0].features[1].x), w = parseFloat(r.tracks[0].features[1].w);
    expect(x + w).toBeCloseTo(100, 2);
  });
  it("a feature starting after now sits at the right edge with minimum width", () => {
    const r = layoutTracks([track("education", [f(2019, 2020), f(2030, 2031)])], 2026);
    const ft = r.tracks[0].features[1];
    expect(ft.w).toBe("0.6%");
    expect(parseFloat(ft.x) + 0.6).toBeCloseTo(100, 2);
  });
  it("education and research stay in one lane when they do not overlap", () => {
    const r = layoutTracks([track("education", [f(2019, 2022), f(2022.5, 2025)])], 2026);
    expect(r.tracks[0].features.map((x) => x.lane)).toEqual([0, 0]);
  });
});

describe("buildTracks", () => {
  const bundle = {
    education: [{ title: "BSc", institution: "FCUP", start_year: 2022, end_year: null, short_label: "BSc" }],
    experience: [{ role: "Trainee", company: "i3S", start_year: 2024, end_year: 2025, short_label: "i3S" }],
    awards: [
      { title: "Poster", issuer: "IJUP", year: 2024 },
      { title: "Undated", issuer: "X", year: null },
    ],
  };
  const projects = [
    { title: "A", date: "2025-04-01", end_date: null, meta: { slug: "a" } },
    { title: "No date", date: null, end_date: null, meta: { slug: "n" } },
  ];
  it("project without date is skipped; awards without year are skipped", () => {
    const t = buildTracks(bundle as never, projects as never);
    const p = t.find((x) => x.name === "projects")!;
    expect(p.features).toHaveLength(1);
    expect(p.features[0].href).toBe("/portfolio/a");
    expect(t.find((x) => x.name === "awards")!.features).toHaveLength(1);
  });
  it("a span ending in December is labelled with its own end year", () => {
    const b = { ...bundle, experience: [{ role: "R", company: "C", start_year: 2021, start_month: 9,
      end_year: 2022, end_month: 12, short_label: "C" }] };
    const f = buildTracks(b as never, [] as never).find((x) => x.name === "research")!.features[0];
    expect(spanLabel(f)).toBe("2021–2022");
  });
  it("an end year before a month-dated start in the same year reads as one year", () => {
    const b = { ...bundle, experience: [{ role: "R", company: "C", start_year: 2022, start_month: 3,
      end_year: 2022, end_month: null, short_label: "C" }] };
    const f = buildTracks(b as never, [] as never).find((x) => x.name === "research")!.features[0];
    expect(spanLabel(f)).toBe("2022");
  });
});

describe("axisTicks", () => {
  it("never yields NaN when from === to", () => {
    const t = axisTicks(2026, 2026);
    expect(t.length).toBe(1);
    expect(t.every((x) => !x.x.includes("NaN"))).toBe(true);
  });
});

describe("layoutTracks: labels", () => {
  const pt = (start: number, label: string) => ({ start, end: start, label, info: "" });
  it("two point features close together get separate lanes, so their labels never overlap", () => {
    const r = layoutTracks(
      [track("awards", [pt(2024.1, "Best Poster Communication, IJUP"), pt(2024.4, "Maria de Sousa scholarship")])],
      2027,
    );
    expect(r.tracks[0].features.map((f) => f.lane)).toEqual([0, 1]);
    expect(r.tracks[0].lanes).toBe(2);
  });
  it("a label near the right edge shifts left and shows in full", () => {
    // A project that started a month before "now": its bar is at the right edge.
    const r = layoutTracks([track("projects", [f(2019, 2020, "old"), f(2026.8, null, "Cladewright")])], 2026.9, 930);
    const g = r.tracks[0].features.find((x) => x.label === "Cladewright")!;
    const n = (s: string) => parseFloat(s);
    const fullLabel = ((11 * 6.6 + 4) / 930) * 100;
    expect(n(g.lw)).toBeCloseTo(fullLabel, 1); // not clipped
    expect(n(g.lx) + n(g.lw)).toBeLessThanOrEqual(100.001); // ends inside the track
    expect(n(g.lx)).toBeLessThan(n(g.x)); // shifted left of the bar start
  });
  it("two right-edge features never print labels over each other", () => {
    const r = layoutTracks(
      [track("projects", [f(2026.3, null, "COMENI workspace"), f(2026.6, null, "Cladewright game")])],
      2026.9,
      930,
    );
    expect(new Set(r.tracks[0].features.map((x) => x.lane)).size).toBe(2);
  });
  it("packs by label footprint into the fewest lanes", () => {
    // Long-lived bar first, then two short ones whose labels fit side by side.
    const r = layoutTracks(
      [track("projects", [f(2019, 2026.9, "Long"), f(2020, 2020.2, "A"), f(2023, 2023.2, "B")])],
      2026.9,
      930,
    );
    expect(r.tracks[0].lanes).toBe(2);
    const lanes = Object.fromEntries(r.tracks[0].features.map((x) => [x.label, x.lane]));
    expect(lanes.A).toBe(lanes.B);
  });
  it("features far enough apart for their labels share a lane", () => {
    const r = layoutTracks([track("awards", [pt(2019.5, "Poster"), pt(2025.5, "Prize")])], 2027);
    expect(r.tracks[0].features.map((f) => f.lane)).toEqual([0, 0]);
  });
  it("a label can end at its bar's end, so a crowded present packs into fewer lanes", () => {
    // The later project's label has no room on its right (the track ends),
    // the earlier one's label would run into the later bar: one ends at its
    // bar instead, and both share a lane.
    const long = "A label long enough to need space";
    const r = layoutTracks(
      [
        track("projects", [
          { label: "x", info: "", start: 2019, end: 2019.1 },
          { label: long, info: "", start: 2025.0, end: 2025.3 },
          { label: long, info: "", start: 2026.2, end: 2026.9 },
        ]),
      ],
      2027,
    );
    const [, a, b] = r.tracks[0].features;
    expect(a.lane).toBe(b.lane);
    expect([a.labelEnd, b.labelEnd]).toContain(true);
    const end = a.labelEnd ? a : b;
    expect(parseFloat(end.lx) + parseFloat(end.lw)).toBeCloseTo(parseFloat(end.x) + parseFloat(end.w), 1);
  });
});
