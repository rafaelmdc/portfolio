import { createHighlighter, type Highlighter } from "shiki";

/** The languages the CMS code block offers (cms/models.py CodeBlock). */
const LANGS = ["python", "bash", "json", "yaml", "sql", "javascript", "html", "css", "r"] as const;

let highlighter: Promise<Highlighter> | null = null;
const get = () =>
  (highlighter ??= createHighlighter({ themes: ["github-light", "github-dark-dimmed"], langs: [...LANGS] }));

/** Server-side syntax highlighting: a `<pre class="shiki">` whose spans carry
    `--shiki-light` / `--shiki-dark` colours (CSS picks one per theme). A
    language Shiki was not loaded with, or "text", is rendered as plain text. */
export async function highlight(code: string, lang: string): Promise<string> {
  const known = (LANGS as readonly string[]).includes(lang);
  try {
    const h = await get();
    return h.codeToHtml(code, {
      lang: known ? lang : "text",
      themes: { light: "github-light", dark: "github-dark-dimmed" },
      defaultColor: false,
    });
  } catch (err) {
    // A failed start must not stay cached (every page with code would fail
    // until a restart): forget it, and serve the code uncoloured this time.
    highlighter = null;
    console.error("highlight: falling back to plain code", err);
    return `<pre class="shiki"><code>${escapeHtml(code)}</code></pre>`;
  }
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
