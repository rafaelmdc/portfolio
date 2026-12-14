import type { StreamBlock, ImageRendition } from "@/lib/types";
import { mediaUrl } from "@/lib/api";
import CodeBlock from "./CodeBlock";
import Technical from "./Technical";
import Callout from "./Callout";
import { splitFootnotes } from "@/lib/footnotes";
import { fill, type SiteText } from "@/lib/text-defaults";

/** Footnotes of a post: how many notes it has (so `[^n]` markers can link) and
    the screen-reader label of a marker. `seen` is shared by every nested list. */
export type Footnotes = { count: number; label: (n: number) => string; seen: Set<number> };

/* ---------- helpers ---------- */
function embedSrc(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

const RADIUS: Record<string, string> = {
  none: "rounded-none",
  sm: "rounded",
  md: "rounded-lg",
  lg: "rounded-2xl",
};

/* ---------- block components ---------- */
function ImageBlock({ value }: { value: Record<string, unknown> }) {
  const img = value.image as ImageRendition | null;
  if (!img) return null;
  const alignment = (value.alignment as string) || "center";
  const widthPct = (value.width_pct as number) || 100;
  const radius = RADIUS[(value.radius as string) || "lg"] ?? "rounded-2xl";
  const caption = value.caption as string;
  const full = alignment === "full" || alignment === "wide";

  const el = (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={mediaUrl(img.url)}
      alt={img.alt}
      width={img.width}
      height={img.height}
      className={`mx-auto block h-auto w-full border border-border ${radius}`}
    />
  );

  return (
    <figure
      className="my-7"
      style={{ maxWidth: full ? "100%" : `${widthPct}%`, marginInline: "auto" }}
    >
      {value.link_url ? (
        <a
          href={value.link_url as string}
          target={value.open_in_new ? "_blank" : undefined}
          rel="noopener noreferrer"
        >
          {el}
        </a>
      ) : (
        el
      )}
      {caption && (
        <figcaption className="mt-2 text-center font-mono text-[12px] text-muted">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

function block(b: StreamBlock, t: SiteText, notes?: Footnotes): React.ReactNode {
  const v = b.value as Record<string, unknown>;
  switch (b.type) {
    case "heading": {
      const Tag = ((v.level as string) || "h2") as "h2" | "h3" | "h4";
      const size =
        Tag === "h2" ? "text-[30px]" : Tag === "h3" ? "text-[24px]" : "text-[20px]";
      return (
        <Tag id={`h-${b.id}`} className={`mb-3 mt-8 font-display font-medium ${size}`}>
          {v.text as string}
        </Tag>
      );
    }
    case "paragraph":
      return (
        <div
          className="rich my-2"
          style={{ textAlign: (v.alignment as CanvasTextAlign) || "left" }}
          dangerouslySetInnerHTML={{
            __html: notes
              ? splitFootnotes(v.text as string, notes.count, { seen: notes.seen, label: notes.label }).html
              : (v.text as string),
          }}
        />
      );
    case "image":
      return <ImageBlock value={v} />;
    case "quote":
      return (
        <blockquote className="my-7 border-l-[3px] border-peach pl-5 font-display text-[22px] italic leading-[1.4]">
          {typeof b.value === "string" ? b.value : (v.quote as string)}
        </blockquote>
      );
    case "embed": {
      const url = (v.url as string) || (b.value as string);
      const src = embedSrc(url);
      return (
        <figure className="my-7">
          {src ? (
            <div className="relative aspect-video overflow-hidden rounded-xl border border-border">
              <iframe
                src={src}
                className="absolute inset-0 h-full w-full"
                title={(v.caption as string) || t.embed_title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <a href={url} className="text-primary underline" target="_blank" rel="noopener noreferrer">
              {url}
            </a>
          )}
          {v.caption ? (
            <figcaption className="mt-2 text-center font-mono text-[12px] text-muted">
              {v.caption as string}
            </figcaption>
          ) : null}
        </figure>
      );
    }
    case "callout":
      return (
        <Callout
          style={(v.style as string) || "info"}
          title={(v.title as string) || ""}
          html={
            notes
              ? splitFootnotes(v.text as string, notes.count, { seen: notes.seen, label: notes.label }).html
              : (v.text as string)
          }
        />
      );
    case "code":
      return <CodeBlock value={v} />;
    case "button": {
      // The site's own button classes: `.prose a` would otherwise paint the
      // label in the button's own colour (purple on purple).
      const variant = (v.variant as string) || "primary";
      const cls = variant === "link" ? "sf-btn-link" : variant === "outline" ? "btn-ghost" : "btn";
      return (
        <p className="sf-btn">
          <a href={v.url as string} className={cls}>
            {v.text as string}
          </a>
        </p>
      );
    }
    case "divider":
      return <hr className="my-9 border-border" />;
    case "spacer": {
      const h = b.value === "lg" ? "h-16" : b.value === "sm" ? "h-4" : "h-9";
      return <div className={h} />;
    }
    case "features": {
      const items = (v.items as { title: string; description: string }[]) || [];
      if (!items.length) return null;
      const headingId = `h-${b.id}`;
      return (
        <section className="project-features" aria-labelledby={headingId}>
          <h2 id={headingId}>{v.title as string}</h2>
          <ul className="project-feature-grid" role="list">
            {items.map((item, index) => (
              <li key={index}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </li>
            ))}
          </ul>
        </section>
      );
    }
    case "gallery": {
      const images = (v.images as ImageRendition[]) || [];
      return (
        <div className="my-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((im, i) => (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              key={i}
              src={mediaUrl(im.thumb || im.url)}
              alt={im.alt}
              className="aspect-square w-full rounded-lg border border-border object-cover"
            />
          ))}
        </div>
      );
    }
    case "section": {
      const inner = (v.inner as StreamBlock[]) || [];
      const title = (v.title as string) || "";
      const summary = (v.summary as string) || "";
      if (v.collapsed) {
        return (
          <Technical id={`section-${b.id}`} title={title} summary={summary}>
            <StreamField blocks={inner} text={t} notes={notes} />
          </Technical>
        );
      }
      const bg =
        v.background === "soft"
          ? "bg-surface"
          : v.background === "contrast"
            ? "bg-hl"
            : "";
      return (
        <div className={`my-6 rounded-2xl ${bg} ${bg ? "p-6" : ""}`}>
          {title ? <h2 className="t-section mb-2">{title}</h2> : null}
          {summary ? <p className="t-small mb-3">{summary}</p> : null}
          <StreamField blocks={inner} text={t} notes={notes} />
        </div>
      );
    }
    case "pdfs": {
      type Pdf = { label?: string; note?: string; url?: string; open_in_new?: boolean };
      const docs = ((v.documents as Pdf[]) || []).filter((d) => d.url);
      if (!docs.length) return null;
      return (
        <div className="my-6">
          {v.title ? <p className="mb-1 font-display text-[18px] font-medium">{v.title as string}</p> : null}
          {v.description ? <p className="mb-3 text-[14px] text-muted">{v.description as string}</p> : null}
          <div className="flex flex-col gap-2.5">
            {docs.map((d, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3"
              >
                <span
                  aria-hidden
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint font-mono text-[10px] font-medium text-chip-ink"
                >
                  {t.pdf_badge}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[13px] text-ink">{d.label || t.pdf_untitled}</p>
                  {d.note ? <p className="truncate text-[11.5px] text-muted">{d.note}</p> : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <a
                    href={mediaUrl(d.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-mono text-[12px] text-[var(--on-primary)] transition hover:-translate-y-0.5"
                  >
                    ⤢ {t.pdf_view}
                  </a>
                  <a
                    href={mediaUrl(d.url)}
                    download
                    aria-label={fill(t.pdf_download_aria, { label: d.label || t.pdf_untitled })}
                    className="inline-flex items-center justify-center rounded-md border border-border px-2.5 py-1.5 font-mono text-[12px] text-muted transition hover:-translate-y-0.5 hover:text-ink"
                  >
                    ↓
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }
    default:
      return null;
  }
}

export default function StreamField({
  blocks,
  text,
  notes,
}: {
  blocks: StreamBlock[];
  text: SiteText;
  notes?: Footnotes;
}) {
  if (!blocks?.length) return null;
  return (
    <>
      {blocks.map((b) => (
        <div key={b.id} id={b.id}>
          {block(b, text, notes)}
        </div>
      ))}
    </>
  );
}
