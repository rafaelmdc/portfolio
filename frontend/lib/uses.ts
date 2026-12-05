import type { UsesCategory, UsesItem } from "./types";
import { fill, type SiteText } from "./text-defaults";

/** The `?project=` value of the "This site" chip. Not a slug (a colon cannot
    appear in one), so a project whose slug is `this-site` cannot collide. All is
    the absence of the parameter, an empty key. */
export const THIS_SITE = ":site";

/** React key of the All chip; likewise cannot equal a slug. */
export const ALL_KEY = ":all";

export type ProjectChip = { key: string; label: string };

/** Filter chips: every project an item points at, in order of first
    appearance, then "This site" if any item runs it. No chips when no item
    names a project. */
export function projectChips(cats: UsesCategory[], t: SiteText): ProjectChip[] {
  const seen = new Map<string, string>();
  let site = false;
  for (const c of cats)
    for (const it of c.items) {
      for (const p of it.projects ?? []) if (!seen.has(p.slug)) seen.set(p.slug, p.title);
      if (it.this_site) site = true;
    }
  const chips = [...seen].map(([key, label]) => ({ key, label }));
  if (site) chips.push({ key: THIS_SITE, label: t.uses_this_site });
  return chips;
}

/** The `?project=` value to filter by: a chip's key, else "" (All). */
export function activeProject(raw: string | string[] | undefined, chips: ProjectChip[]): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v && chips.some((c) => c.key === v) ? v : "";
}

/** Lit under All; otherwise only the packages the project (or this site) uses.
    Dimmed packages stay in the file so it keeps its shape. */
export function itemLit(item: UsesItem, key: string): boolean {
  if (!key) return true;
  if (key === THIS_SITE) return !!item.this_site;
  return (item.projects ?? []).some((p) => p.slug === key);
}

/** Categories that have at least one package. */
export function shownCategories(cats: UsesCategory[]): UsesCategory[] {
  return cats.filter((c) => c.items.length > 0);
}

/** The window-bar count: `n` packages, or `n of total used by project`. */
export function countText(lit: number, total: number, projectLabel: string, key: string, t: SiteText): string {
  if (key) return fill(t.uses_count_filtered, { n: String(lit), total: String(total), project: projectLabel });
  return fill(total === 1 ? t.uses_count_one : t.uses_count, { n: String(total) });
}
