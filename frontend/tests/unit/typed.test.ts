import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Typed from "@/components/term/Typed";

const spans = (html: string) => [...html.matchAll(/<span class="ch"[^>]*>([^<]*)<\/span>/g)].map((m) => m[1]);

describe("Typed", () => {
  it("splits by code point, so an emoji is one whole span", () => {
    const html = renderToStaticMarkup(createElement(Typed, { text: "DNA 🧬!" }));
    expect(spans(html)).toEqual(["D", "N", "A", "🧬", "!"]);
    expect(html).toContain("--n:6");
    expect(html).not.toMatch(/[\uD800-\uDFFF](?![\uDC00-\uDFFF])/u);
  });
  it("highlights the phrase after an astral character at the right place", () => {
    const html = renderToStaticMarkup(createElement(Typed, { text: "🧬 reproducible code", highlight: "code" }));
    const hl = /<span class="hl"[^>]*>(.*?)<\/span><\/h1>/.exec(html)?.[1] ?? "";
    expect(spans(hl)).toEqual(["c", "o", "d", "e"]);
  });
});
