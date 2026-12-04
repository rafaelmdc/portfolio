import type { StreamBlock } from "./types";

const SKIP = new Set(["a", "code", "pre"]);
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
  const link = (m: string, d: string) => {
    const n = Number(d);
    if (n < 1 || n > noteCount) return m;
    if (!used.includes(n)) used.push(n);
    const id = seen.has(n) ? "" : ` id="ref-${n}"`;
    seen.add(n);
    const label = opts.label ? ` aria-label="${attr(opts.label(n))}"` : "";
    return `<sup><a href="#fn-${n}"${id} class="fnref"${label}>${n}</a></sup>`;
  };
  // Only text is rewritten: tags (and so attributes) are kept as they are, and
  // so is text inside a link or code, where a nested link would be invalid.
  let skip = 0;
  const out = html
    .split(/(<[^>]*>)/)
    .map((part) => {
      if (part.startsWith("<")) {
        const tag = /^<\s*(\/?)\s*([a-zA-Z0-9]+)/.exec(part);
        if (tag && SKIP.has(tag[2].toLowerCase())) {
          if (tag[1]) skip = Math.max(0, skip - 1);
          else if (!part.endsWith("/>")) skip += 1;
        }
        return part;
      }
      return skip ? part : part.replace(MARK, link);
    })
    .join("");
  return { html: out, used };
}

/** The note numbers that some paragraph or callout of `blocks` refers to (sections included). */
export function usedNotes(blocks: StreamBlock[], noteCount: number): Set<number> {
  const found = new Set<number>();
  const walk = (list: StreamBlock[]) => {
    for (const b of list) {
      const v = b.value as Record<string, unknown> | null;
      if ((b.type === "paragraph" || b.type === "callout") && typeof v?.text === "string") {
        for (const n of splitFootnotes(v.text, noteCount).used) found.add(n);
      } else if (b.type === "section" && Array.isArray(v?.inner)) {
        walk(v.inner as StreamBlock[]);
      }
    }
  };
  walk(blocks);
  return found;
}
