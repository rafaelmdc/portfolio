import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import type { SiteBundle } from "@/lib/types";
import { textOf, type SiteText } from "@/lib/text-defaults";

type RemoteKind = "github" | "linkedin" | "orcid" | "rss";
type Remote = { kind: RemoteKind; label: string; short: string; href: string; external: boolean };

/** A glyph per remote, coloured by CSS (.vf-glyph-<kind>). Decoration only. */
const GLYPH: Record<RemoteKind, string> = { github: "⎇", linkedin: "▣", orcid: "◎", rss: "◉" };

function remotes(bundle: SiteBundle | null, t: SiteText): Remote[] {
  const out: Remote[] = [];
  const c = bundle?.contact;
  if (c?.show_github && c.github_username)
    out.push({
      kind: "github",
      label: t.remote_github,
      short: t.remote_github_short,
      href: `https://github.com/${c.github_username}`,
      external: true,
    });
  if (c?.show_linkedin && c.linkedin_url)
    out.push({ kind: "linkedin", label: t.remote_linkedin, short: t.remote_linkedin_short, href: c.linkedin_url, external: true });
  if (bundle?.orcid_id)
    out.push({
      kind: "orcid",
      label: t.remote_orcid,
      short: t.remote_orcid_short,
      href: `https://orcid.org/${bundle.orcid_id}`,
      external: true,
    });
  out.push({ kind: "rss", label: t.rss_label, short: t.rss_short, href: "/blog/feed.xml", external: false });
  return out;
}

function buffers(t: SiteText) {
  return [
    { cmd: t.footer_buf_work, short: t.footer_short_work, href: "/portfolio" },
    { cmd: t.footer_buf_writing, short: t.footer_short_writing, href: "/blog" },
    { cmd: t.footer_buf_about, short: t.footer_short_about, href: "/about" },
    { cmd: t.footer_buf_uses, short: t.footer_short_uses, href: "/uses" },
  ];
}

function ext(r: Remote) {
  return r.external ? { target: "_blank", rel: "noopener noreferrer" } : {};
}

export default function VimFooter({ bundle }: { bundle: SiteBundle | null }) {
  const t = textOf(bundle);
  const rs = remotes(bundle, t);
  const bufs = buffers(t);
  return (
    <footer className="vf">
      {/* phone: two lines of links; the bottom bar is the status line */}
      <div className="m-only wrap vf-m">
        <span className="vf-dim">{t.footer_phone_buffers} </span>
        {bufs.map((b, i) => (
          <span key={b.href}>
            {i > 0 && " · "}
            <Link href={b.href}>{b.short}</Link>
          </span>
        ))}
        <br />
        <span className="vf-dim">{t.footer_phone_remotes} </span>
        {rs.map((r, i) => (
          <span key={r.href}>
            {i > 0 && " · "}
            <a href={r.href} {...ext(r)}>
              {r.short}
            </a>
          </span>
        ))}
        <br />
        <span className="vf-dim">{t.footer_phone_theme} </span>
        <ThemeToggle label={t.theme_label} />
      </div>
      <div className="wrap vf-g3">
        <div className="vf-col">
          <span className="vf-name">{t.footer_fn_name}</span>
          {t.footer_quote ? (
            <span className="vf-small">
              <span className="vf-dim"># </span>“{t.footer_quote}”
            </span>
          ) : null}
        </div>
        <div className="vf-col">
          <span className="vf-small">
            <span className="vf-dim"># </span>
            {t.footer_buffers_title}
          </span>
          {bufs.map((b) => (
            <Link key={b.href} href={b.href}>
              {b.cmd}
            </Link>
          ))}
        </div>
        <div className="vf-col">
          <span className="vf-small">
            <span className="vf-dim"># </span>
            {t.footer_remotes_title}
          </span>
          {rs.map((r) => (
            <a key={r.href} href={r.href} className="vf-remote" {...ext(r)}>
              <span className={`vf-glyph vf-glyph-${r.kind}`} aria-hidden="true">{GLYPH[r.kind]}</span>
              {r.label}
            </a>
          ))}
        </div>
      </div>
      <div className="vimbar">
        <span className="vim-mode">{t.footer_mode}</span>
        <span className="vim-branch">⎇ {t.nav_branch}</span>
        <span className="vim-file">{t.footer_file}</span>
        <span className="vim-enc">{t.footer_encoding}</span>
        <span className="vim-seq">{t.footer_seq}</span>
      </div>
      <div className="vf-wq">
        {t.footer_wq}
        {t.footer_signoff ? <span className="vf-dim"> — {t.footer_signoff}</span> : null}
        <span className="cursor" />
      </div>
      <div className="m-only vf-spacer" />
    </footer>
  );
}
