import { describe, it, expect } from "vitest";
import { TEXT_DEFAULTS, fill, textOf } from "@/lib/text-defaults";
import defaultSite from "../e2e/fixtures/default/site.json";
import emptySite from "../e2e/fixtures/empty/site.json";
import edgeSite from "../e2e/fixtures/edge/site.json";

describe("text-defaults", () => {
  it("has exactly the keys of the fixtures' text (the server's SiteText)", () => {
    const keys = Object.keys(TEXT_DEFAULTS).sort();
    for (const site of [defaultSite, emptySite, edgeSite]) {
      expect(Object.keys(site.text).sort()).toEqual(keys);
    }
  });

  it("the default fixture carries the defaults, so a fresh database renders the board", () => {
    const { location_label, ...rest } = defaultSite.text;
    const { location_label: _l, ...want } = TEXT_DEFAULTS;
    void _l;
    expect(location_label).toBe("Porto, PT");
    expect(rest).toEqual(want);
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fill("mail {name} {x}", { name: "rafael" })).toBe("mail rafael {x}");
  });

  it("textOf falls back to the defaults for a missing bundle or key", () => {
    expect(textOf(null)).toEqual(TEXT_DEFAULTS);
    expect(textOf({ text: { nav_home: "start" } as never }).nav_home).toBe("start");
    expect(textOf({ text: { nav_home: "start" } as never }).nav_work).toBe(TEXT_DEFAULTS.nav_work);
  });
});
