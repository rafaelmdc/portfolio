import { describe, it, expect } from "vitest";
import { sortTimeline, yearsLabel, splitSkills, neofetchRows } from "@/lib/about";
import { TEXT_DEFAULTS as t } from "@/lib/text-defaults";

const e = (start_year: number, end_year: number | null, name = "x") => ({ start_year, end_year, name });

describe("about helpers", () => {
  it("sorts newest start first; on a tie the open-ended entry first, then the later end", () => {
    const out = sortTimeline([e(2021, 2022, "a"), e(2025, 2026, "b"), e(2025, null, "c"), e(2025, 2027, "d")]);
    expect(out.map((x) => x.name)).toEqual(["c", "d", "b", "a"]);
  });

  it("does not mutate its input", () => {
    const input = [e(2020, 2021), e(2024, null)];
    sortTimeline(input);
    expect(input[0].start_year).toBe(2020);
  });

  it("labels years from the CMS template, with the Present word when ongoing", () => {
    expect(yearsLabel(e(2025, null), t)).toBe("2025 — Present");
    expect(yearsLabel(e(2022, 2025), t)).toBe("2022 — 2025");
  });

  it("adds the month name when a month is set (#54)", () => {
    expect(yearsLabel({ start_year: 2022, start_month: 3, end_year: 2025, end_month: 6 }, t)).toBe("Mar 2022 — Jun 2025");
    expect(yearsLabel({ start_year: 2024, start_month: 9, end_year: null }, t)).toBe("Sep 2024 — Present");
    expect(yearsLabel({ start_year: 2020, end_year: 2021, end_month: 1 }, t)).toBe("2020 — Jan 2021");
  });

  it("sorts by month inside a year", () => {
    const out = sortTimeline([
      { start_year: 2025, start_month: 2, end_year: 2025, name: "feb" },
      { start_year: 2025, start_month: 10, end_year: 2025, name: "oct" },
      { start_year: 2025, end_year: 2025, name: "none" },
    ]);
    expect(out.map((x) => x.name)).toEqual(["oct", "feb", "none"]);
  });

  it("groups skills; an unknown or missing group counts as computational; empty groups are dropped", () => {
    const s = (name: string, group?: string) => ({ name, description: "", icon: "", group });
    const g = splitSkills([s("a", "biology"), s("b", "computational"), s("c"), s("d", "weird")]);
    expect(g.biology.map((x) => x.name)).toEqual(["a"]);
    expect(g.computational.map((x) => x.name)).toEqual(["b", "c", "d"]);
    expect(splitSkills([s("a", "computational")]).biology).toEqual([]);
  });

  it("appends the computed rows after the CMS rows, skipping the ones without data", () => {
    const base = [{ key: "OS", value: "Fedora" }];
    const rows = neofetchRows(base, { building_since: 2019, projects_count: 8 }, t);
    expect(rows).toEqual([
      { key: "OS", value: "Fedora" },
      { key: "Uptime", value: "coding since 2019" },
      { key: "Projects", value: "8 shipped" },
    ]);
    expect(neofetchRows(undefined, { building_since: null, projects_count: 0 }, t)).toEqual([]);
  });
});
