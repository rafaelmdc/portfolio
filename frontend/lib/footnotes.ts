import type { StreamBlock } from "./types";

const MARK = /\[\^(\d+)\]/g;

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Turns `[^n]` markers (1 ≤ n ≤ `noteCount`) into superscript links to the
    note `#fn-n`. The first use of a note carries `id="ref-n"`, which the note
    links back to; later uses link without an id. `opts.seen` carries that
    "first use" across paragraphs. A marker outside the range stays as text. */
export function splitFootnotes(
  html: string,
  noteCount: number,
  opts: { seen?: Set<number>; label?: (n: number) => string } = {},
): { html: string; used: number[] } {
  const seen = opts.seen ?? new Set<number>();
  const used: number[] = [];
  const out = html.replace(MARK, (m, d: string) => {
    const n = Number(d);
    if (n < 1 || n > noteCount) return m;
    if (!used.includes(n)) used.push(n);
    const id = seen.has(n) ? "" : ` id="ref-${n}"`;
    seen.add(n);
    const label = opts.label ? ` aria-label="${attr(opts.label(n))}"` : "";
    return `<sup><a href="#fn-${n}"${id} class="fnref"${label}>${n}</a></sup>`;
  });
  return { html: out, used };
}

/** The note numbers that some paragraph of `blocks` refers to (sections included). */
export function usedNotes(blocks: StreamBlock[], noteCount: number): Set<number> {
  const found = new Set<number>();
  const walk = (list: StreamBlock[]) => {
    for (const b of list) {
      const v = b.value as Record<string, unknown> | null;
      if (b.type === "paragraph" && typeof v?.text === "string") {
        for (const n of splitFootnotes(v.text, noteCount).used) found.add(n);
      } else if (b.type === "section" && Array.isArray(v?.inner)) {
        walk(v.inner as StreamBlock[]);
      }
    }
  };
  walk(blocks);
  return found;
}
