import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import type { SiteBundle } from "@/lib/types";

type Remote = { label: string; short: string; href: string; external: boolean };

function remotes(bundle: SiteBundle | null): Remote[] {
  const out: Remote[] = [];
  const c = bundle?.contact;
  if (c?.show_github && c.github_username)
    out.push({
      label: "origin → github",
      short: "github",
      href: `https://github.com/${c.github_username}`,
      external: true,
    });
  if (c?.show_linkedin && c.linkedin_url)
    out.push({ label: "linkedin", short: "linkedin", href: c.linkedin_url, external: true });
  if (bundle?.orcid_id)
    out.push({
      label: "orcid",
      short: "orcid",
      href: `https://orcid.org/${bundle.orcid_id}`,
      external: true,
    });
  out.push({ label: "rss.xml", short: "rss", href: "/blog/feed.xml", external: false });
  return out;
}

const BUFFERS = [
  { cmd: ":e work/", short: "work", href: "/portfolio" },
  { cmd: ":e writing/", short: "writing", href: "/blog" },
  { cmd: ":e about.md", short: "about", href: "/about" },
  { cmd: ":e uses.yml", short: "uses", href: "/uses" },
];

function ext(r: Remote) {
  return r.external ? { target: "_blank", rel: "noopener noreferrer" } : {};
}

export default function VimFooter({ bundle }: { bundle: SiteBundle | null }) {
  const rs = remotes(bundle);
  return (
    <footer className="vf">
      {/* phone: two lines of links; the bottom bar is the status line */}
      <div className="m-only wrap vf-m">
        <span className="vf-dim">:e </span>
        {BUFFERS.map((b, i) => (
          <span key={b.href}>
            {i > 0 && " · "}
            <Link href={b.href}>{b.short}</Link>
          </span>
        ))}
        <br />
        <span className="vf-dim">remotes </span>
        {rs.map((r, i) => (
          <span key={r.short}>
            {i > 0 && " · "}
            <a href={r.href} {...ext(r)}>
              {r.short}
            </a>
          </span>
        ))}
        <br />
        <span className="vf-dim">:set theme </span>
        <ThemeToggle />
      </div>
      <div className="wrap vf-g3">
        <div className="vf-col">
          <span className="vf-name">rafael.duarte-correia()</span>
          <span className="vf-small">
            <span className="vf-dim"># </span>“Equal parts biologist, coder, and a connoisseur of
            useless facts.”
          </span>
        </div>
        <div className="vf-col">
          <span className="vf-small">
            <span className="vf-dim"># </span>open a buffer
          </span>
          {BUFFERS.map((b) => (
            <Link key={b.href} href={b.href}>
              {b.cmd}
            </Link>
          ))}
        </div>
        <div className="vf-col">
          <span className="vf-small">
            <span className="vf-dim"># </span>remotes
          </span>
          {rs.map((r) => (
            <a key={r.short} href={r.href} {...ext(r)}>
              {r.label}
            </a>
          ))}
        </div>
      </div>
      <div className="vimbar">
        <span className="vim-mode">NORMAL</span>
        <span className="vim-branch">⎇ main</span>
        <span className="vim-file">~/rafael/index.md</span>
        <span className="vim-enc">utf-8 · unix · porto</span>
        <span className="vim-seq">ATG … TAG</span>
      </div>
      <div className="vf-wq">
        :wq <span className="vf-dim">— stop codon reached, thanks for reading</span>
        <span className="cursor" />
      </div>
      <div className="m-only vf-spacer" />
    </footer>
  );
}
