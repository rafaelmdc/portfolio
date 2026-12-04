import { describe, it, expect } from "vitest";
import { THIS_SITE, activeProject, countText, itemLit, projectChips, shownCategories } from "@/lib/uses";
import { TEXT_DEFAULTS as t } from "@/lib/text-defaults";
import type { UsesCategory, UsesItem } from "@/lib/types";

const it_ = (name: string, projects: [string, string][] = [], this_site = false): UsesItem => ({
  name,
  detail: "",
  url: "",
  projects: projects.map(([title, slug]) => ({ title, slug })),
  this_site,
});
const cats: UsesCategory[] = [
  { heading: "a", items: [it_("x", [["COMENI", "comeni"], ["Braid", "braid"]]), it_("y", [], true)] },
  { heading: "empty", items: [] },
  { heading: "b", items: [it_("z", [["Braid", "braid"], ["Atlas", "atlas"]]), it_("w")] },
];

describe("uses helpers", () => {
  it("chips are the referenced projects by first appearance, then This site", () => {
    expect(projectChips(cats, t)).toEqual([
      { key: "comeni", label: "COMENI" },
      { key: "braid", label: "Braid" },
      { key: "atlas", label: "Atlas" },
      { key: THIS_SITE, label: t.uses_this_site },
    ]);
  });

  it("no This site chip when no item runs the site; items without the fields are fine", () => {
    const bare = [{ heading: "h", items: [{ name: "n", detail: "", url: "" }] }];
    expect(projectChips(bare, t)).toEqual([]);
    expect(projectChips([], t)).toEqual([]);
  });

  it("the reserved values are not slugs, so a project called this-site is its own chip", () => {
    expect(THIS_SITE).not.toMatch(/^[\w-]+$/);
    const clash: UsesCategory[] = [{ heading: "a", items: [it_("x", [["Clash", "this-site"]], true)] }];
    const chips = projectChips(clash, t);
    expect(chips.map((c) => c.key)).toEqual(["this-site", THIS_SITE]);
    expect(activeProject("this-site", chips)).toBe("this-site");
    expect(activeProject(THIS_SITE, chips)).toBe(THIS_SITE);
  });

  it("an unknown or repeated slug means All", () => {
    const chips = projectChips(cats, t);
    expect(activeProject("braid", chips)).toBe("braid");
    expect(activeProject(["atlas", "braid"], chips)).toBe("atlas");
    expect(activeProject("nope", chips)).toBe("");
    expect(activeProject(undefined, chips)).toBe("");
  });

  it("an item is lit under All, or when it uses the project / is on this site", () => {
    const [x, y] = cats[0].items;
    expect(itemLit(x, "")).toBe(true);
    expect(itemLit(y, "")).toBe(true);
    expect(itemLit(x, "comeni")).toBe(true);
    expect(itemLit(y, "comeni")).toBe(false);
    expect(itemLit(y, THIS_SITE)).toBe(true);
    expect(itemLit(x, THIS_SITE)).toBe(false);
  });

  it("drops categories without items", () => {
    expect(shownCategories(cats).map((c) => c.heading)).toEqual(["a", "b"]);
  });

  it("counts from the CMS templates, singular and filtered", () => {
    expect(countText(4, 4, "", "", t)).toBe("4 packages");
    expect(countText(1, 1, "", "", t)).toBe("1 package");
    expect(countText(2, 4, "COMENI", "comeni", t)).toBe("2 of 4 used by COMENI");
  });
});
