import { fill, type SiteText } from "./text-defaults";
import type { SiteBundle } from "./types";

type Span = {
  start_year: number;
  end_year: number | null;
  start_month?: number | null;
  end_month?: number | null;
};

/** A year plus an optional month (1-12) as one sortable number: 2022 + Mar -> 2022.17.
    A year without a month counts as its start (2022 -> 2022). */
export function yearMonth(year: number, month?: number | null): number {
  return month ? year + (month - 1) / 12 : year;
}

/** Newest first by start (month-aware); on a tie the open-ended entry leads,
    then the later end. Returns a new array. */
export function sortTimeline<T extends Span>(items: readonly T[]): T[] {
  const start = (x: Span) => yearMonth(x.start_year, x.start_month);
  const end = (x: Span) => (x.end_year === null ? Infinity : yearMonth(x.end_year, x.end_month));
  return [...items].sort((a, b) => start(b) - start(a) || end(b) - end(a));
}

/** `2022`, or `Mar 2022` when the month is set. Month names come from the CMS
    (`date_months`, space-separated). */
export function monthYear(year: number, month: number | null | undefined, t: SiteText): string {
  const m = month ? t.date_months.split(/\s+/)[month - 1] : "";
  return m ? `${m} ${year}` : String(year);
}

/** `2022 — 2025`, `Mar 2022 — Jun 2025`, or `2025 — Present` for an ongoing
    entry (CMS template). */
export function yearsLabel(x: Span, t: SiteText): string {
  return fill(t.about_years, {
    start: monthYear(x.start_year, x.start_month, t),
    end: x.end_year === null ? t.about_present : monthYear(x.end_year, x.end_month, t),
  });
}

type Skill = SiteBundle["skills"][number];

/** Skills by group. Anything not tagged biology counts as computational, so a
    skill is never silently dropped. An empty group is an empty array. */
export function splitSkills(skills: readonly Skill[]): { computational: Skill[]; biology: Skill[] } {
  return {
    biology: skills.filter((s) => s.group === "biology"),
    computational: skills.filter((s) => s.group !== "biology"),
  };
}

/** The CMS neofetch rows, then Uptime and Projects computed from the profile
    (each left out when there is nothing to say). */
export function neofetchRows(
  rows: SiteBundle["neofetch"],
  extra: Pick<SiteBundle["about_extra"], "building_since" | "projects_count">,
  t: SiteText,
): { key: string; value: string }[] {
  const out = [...(rows ?? [])];
  if (extra.building_since) {
    out.push({ key: t.about_neofetch_uptime_key, value: fill(t.about_neofetch_uptime_value, { year: String(extra.building_since) }) });
  }
  if (extra.projects_count > 0) {
    out.push({ key: t.about_neofetch_projects_key, value: fill(t.about_neofetch_projects_value, { n: String(extra.projects_count) }) });
  }
  return out;
}
