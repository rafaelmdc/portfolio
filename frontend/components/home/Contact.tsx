import type { SiteBundle } from "@/lib/types";
import { mediaUrl } from "@/lib/api";
import Win from "@/components/term/Win";

const DEFAULT_NOTE = "thesis projects, internships, or a pipeline\nthat needs a second pair of eyes";

/** Contact: the headline, a zsh window (desktop) and the four commands. */
export default function Contact({ bundle }: { bundle: SiteBundle }) {
  const { contact, copy, cv } = bundle;
  const handle = ((contact.full_name || "rafael").split(/\s+/)[0] || "rafael").toLowerCase();
  const headline = copy.contact_headline || "Let’s make scientific research easier to reproduce.";
  const note = (copy.contact_note || DEFAULT_NOTE).split("\n").filter(Boolean);
  const links = [
    contact.show_email && contact.email ? { href: `mailto:${contact.email}`, label: `mail ${handle}` } : null,
    contact.show_github && contact.github_username
      ? { href: `https://github.com/${contact.github_username}`, label: "open github" }
      : null,
    contact.show_linkedin && contact.linkedin_url ? { href: contact.linkedin_url, label: "open linkedin" } : null,
    cv.enabled && cv.url ? { href: mediaUrl(cv.url), label: "cat cv.pdf" } : null,
  ].filter((l): l is { href: string; label: string } => l !== null);

  return (
    <section className="sec" id="contact" data-home="contact">
      <div className="wrap w-narrow contact">
        <p className="eyebrow">contact</p>
        <h2 className="t-title">{headline}</h2>
        <Win title="zsh" className="d-only contact-win">
          <pre>
            <span className="s">$</span> echo <span className="y">&quot;hi {handle}, saw your work&quot;</span> | mail {handle}
            {note.map((l, i) => (
              <span key={i}>
                {"\n"}
                <span className="c"># {l}</span>
              </span>
            ))}
          </pre>
        </Win>
        {links.length ? (
          <div className="contact-cmds">
            {links.map((l, i) => (
              <a key={l.href} className={i === 0 ? "btn" : "btn-ghost"} href={l.href} rel={l.href.startsWith("http") ? "noopener" : undefined}>
                {l.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
