import { describe, it, expect } from "vitest";
import { INTRO_COOKIE, shouldPlayIntro, introScript } from "@/lib/intro";

const CASES = [
  { cookie: "", search: "", reducedMotion: false, want: true },
  { cookie: "a=1; rc_intro=1", search: "", reducedMotion: false, want: false },
  { cookie: "rc_intro=1", search: "?intro", reducedMotion: false, want: true },
  { cookie: "", search: "", reducedMotion: true, want: false },
  { cookie: "xrc_intro=1", search: "", reducedMotion: false, want: true },
];

describe("shouldPlayIntro", () => {
  it("names the cookie", () => expect(INTRO_COOKIE).toBe("rc_intro"));
  for (const c of CASES) {
    it(`${JSON.stringify(c)} -> ${c.want}`, () => {
      const { want, ...opts } = c;
      expect(shouldPlayIntro(opts)).toBe(want);
    });
  }
});

describe("introScript agrees with shouldPlayIntro", () => {
  for (const c of CASES) {
    it(JSON.stringify(c), () => {
      const doc = { cookie: c.cookie, documentElement: { dataset: {} as Record<string, string> } };
      const win = { matchMedia: () => ({ matches: c.reducedMotion }) };
      new Function("document", "window", "location", introScript)(doc, win, { search: c.search });
      expect(doc.documentElement.dataset.intro === "1").toBe(c.want);
      // the session cookie is written only when the intro plays
      expect(doc.cookie.includes("rc_intro=1; path=/; SameSite=Lax")).toBe(c.want);
    });
  }
});
