import { highlight } from "@/lib/highlight";
import CopyButton from "./CopyButton";

/** A code block, highlighted on the server (Shiki); only the copy button is
    client code. Token colours follow the site theme in both styles. */
export default async function CodeBlock({ value }: { value: Record<string, unknown> }) {
  const terminal = value.style === "terminal";
  const code = (value.code as string) || "";
  const caption = (value.caption as string) || "";
  const language = (value.language as string) || "text";
  const html = await highlight(code, language);

  const block = (
    <div
      className={`code-block group relative my-7 overflow-hidden rounded-xl border border-border ${
        terminal ? "code-terminal bg-[var(--panel)] text-[var(--panel-ink)]" : "bg-surface"
      }`}
    >
      {Boolean(value.title || value.language) && (
        <div className="flex items-center justify-between border-b border-border/40 px-4 py-2 font-mono text-[11.5px] text-muted">
          <span>{(value.title as string) || ""}</span>
          <span>{value.language as string}</span>
        </div>
      )}
      <CopyButton code={code} />
      <div className="code-body" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
  if (!caption) return block;
  return (
    <figure className="code-fig">
      {block}
      <figcaption className="meta">{caption}</figcaption>
    </figure>
  );
}
