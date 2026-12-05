import { afterEach, describe, it, expect, vi } from "vitest";
import { fontCssUrl, getOgFonts, loadGoogleFont, OG_FONT_TIMEOUT_MS } from "@/lib/og";

describe("og font url", () => {
  it("asks for exactly the card's characters, so a glyph like ∩ is in the file", () => {
    const url = new URL(fontCssUrl("JetBrains Mono", 700, "# Bioinformatics · biology ∩ data"));
    expect(url.searchParams.get("text")).toBe("# Bioinformatics · biology ∩ data");
    expect(url.search).toContain(encodeURIComponent("∩"));
    expect(url.searchParams.get("family")).toBe("JetBrains Mono:wght@700");
  });
  it("without text it is the plain family request", () => {
    expect(new URL(fontCssUrl("JetBrains Mono", 400)).searchParams.has("text")).toBe(false);
  });
});

describe("og font loading", () => {
  afterEach(() => vi.unstubAllGlobals());

  const css = "@font-face { src: url(https://fonts.gstatic.com/x.ttf) format('truetype'); }";
  const ok = (body: string | ArrayBuffer) => new Response(body, { status: 200 });

  it("every request carries a timeout signal", async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      signals.push(init?.signal);
      return url.includes("css2") ? ok(css) : ok(new ArrayBuffer(8));
    }));
    const timeout = vi.spyOn(AbortSignal, "timeout");
    expect(await loadGoogleFont("JetBrains Mono", 400)).not.toBeNull();
    expect(signals).toHaveLength(2);
    for (const s of signals) expect(s).toBeInstanceOf(AbortSignal);
    // both signals come from AbortSignal.timeout(OG_FONT_TIMEOUT_MS), and that is 3s
    expect(OG_FONT_TIMEOUT_MS).toBe(3000);
    expect(timeout).toHaveBeenCalledTimes(2);
    expect(timeout.mock.calls.map((c) => c[0])).toEqual([3000, 3000]);
    expect(signals).toEqual(timeout.mock.results.map((r) => r.value));
    timeout.mockRestore();
  });

  it("a request that times out gives null instead of hanging the card", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    }));
    expect(await loadGoogleFont("JetBrains Mono", 700, "abc")).toBeNull();
  });

  it("a failed load is not cached: the next request tries again", async () => {
    let fail = true;
    const fetchMock = vi.fn(async (url: string) => {
      if (fail) throw new TypeError("fetch failed");
      return url.includes("css2") ? ok(css) : ok(new ArrayBuffer(8));
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await getOgFonts("retry-me")).toEqual([]);
    fail = false;
    const fonts = await getOgFonts("retry-me");
    expect(fonts.map((f) => f.name)).toContain("JetBrains Mono");
    // and a good load is cached: no more requests for the same text
    const calls = fetchMock.mock.calls.length;
    await getOgFonts("retry-me");
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});
