import { fill, type SiteText } from "./text-defaults";
import type { SiteBundle } from "./types";

type Span = { start_year: number; end_year: number | null };

/** Newest first by start year; on a tie the open-ended entry leads, then the
    later end year. Returns a new array. */
export function sortTimeline<T extends Span>(items: readonly T[]): T[] {
  const end = (x: Span) => (x.end_year === null ? Infinity : x.end_year);
  return [...items].sort((a, b) => b.start_year - a.start_year || end(b) - end(a));
}

/** `2022 — 2025`, or `2025 — Present` for an ongoing entry (CMS template). */
export function yearsLabel(start: number, end: number | null, t: SiteText): string {
  return fill(t.about_years, { start: String(start), end: end === null ? t.about_present : String(end) });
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
