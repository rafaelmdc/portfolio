import { describe, it, expect, vi } from "vitest";

// The first highlighter start fails (e.g. a grammar failed to load); later ones work.
const real = await vi.importActual<typeof import("shiki")>("shiki");
let calls = 0;
vi.mock("shiki", () => ({
  createHighlighter: (...args: Parameters<typeof real.createHighlighter>) =>
    ++calls === 1 ? Promise.reject(new Error("boom")) : real.createHighlighter(...args),
}));

describe("highlight when the highlighter fails to start", () => {
  it("serves escaped plain code instead of throwing, then recovers", async () => {
    const { highlight } = await import("@/lib/highlight");
    const plain = await highlight("<b>x</b> && y", "python");
    expect(plain).toContain("<pre");
    expect(plain).toContain("&lt;b&gt;x&lt;/b&gt; &amp;&amp; y");
    const coloured = await highlight("def f(): pass", "python");
    expect(coloured).toContain("--shiki-light:");
  });
});
