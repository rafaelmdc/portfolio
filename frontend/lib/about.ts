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
type SkillGroupMeta = NonNullable<SiteBundle["skill_groups"]>[number];
export type SkillGroupView = { key: string; label: string; color: string; items: Skill[] };

/** CMS colour names -> theme tokens (the genome palette, so both themes work). */
const GROUP_COLORS: Record<string, string> = {
  blue: "var(--c-comp)",
  green: "var(--c-bio)",
  amber: "var(--nG)",
  red: "var(--nT)",
  purple: "var(--primary)",
};
const FALLBACK_COLORS = Object.values(GROUP_COLORS);

/** Skills under the CMS skill groups, in the groups' order. A skill whose group
    is missing or unknown joins the first group, so it is never silently
    dropped. Groups with no skills are left out. Without a `skill_groups` list
    (an older API) the groups are the distinct `group` keys, in first-seen order. */
export function groupSkills(skills: readonly Skill[], groups?: readonly SkillGroupMeta[] | null): SkillGroupView[] {
  // An older API: a skill without a group was "computational".
  const own = (s: Skill) => s.group || (groups?.length ? "" : "computational");
  const metas: SkillGroupMeta[] = groups?.length
    ? [...groups]
    : [...new Set(skills.map(own))].map((key) => ({
        key,
        name: key.charAt(0).toUpperCase() + key.slice(1),
        color: "",
      }));
  if (!metas.length) return [];
  const known = new Set(metas.map((g) => g.key));
  const keyOf = (s: Skill) => (known.has(own(s)) ? own(s) : metas[0].key);
  return metas
    .map((g, i) => ({
      key: g.key,
      label: g.name,
      color: GROUP_COLORS[g.color] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length],
      items: skills.filter((s) => keyOf(s) === g.key),
    }))
    .filter((g) => g.items.length);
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
