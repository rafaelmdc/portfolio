import type { SiteBundle } from "@/lib/types";
import { mediaUrl } from "@/lib/api";
import Win from "@/components/term/Win";
import { fill, textOf } from "@/lib/text-defaults";

/** The echo command, with its quoted message in yellow. */
function Cmd({ cmd }: { cmd: string }) {
  return (
    <>
      {cmd.split(/("[^"]*")/).map((part, i) =>
        part.startsWith('"') ? <span key={i} className="y">{part}</span> : part,
      )}
    </>
  );
}

/** Contact: the headline, a zsh window (desktop) and the four commands. */
export default function Contact({ bundle }: { bundle: SiteBundle }) {
  const { contact, copy, cv } = bundle;
  const t = textOf(bundle);
  const handle = ((contact.full_name || t.site_handle).split(/\s+/)[0] || t.site_handle).toLowerCase();
  const vars = { name: handle };
  const headline = copy.contact_headline || t.home_contact_title;
  const note = (copy.contact_note || t.home_contact_note).split("\n").filter(Boolean);
  const links = [
    contact.show_email && contact.email ? { href: `mailto:${contact.email}`, label: fill(t.contact_link_mail, vars) } : null,
    contact.show_github && contact.github_username
      ? { href: `https://github.com/${contact.github_username}`, label: t.contact_link_github }
      : null,
    contact.show_linkedin && contact.linkedin_url ? { href: contact.linkedin_url, label: t.contact_link_linkedin } : null,
    cv.enabled && cv.url ? { href: mediaUrl(cv.url), label: t.contact_link_cv } : null,
  ].filter((l): l is { href: string; label: string } => l !== null);

  return (
    <section className="sec" id="contact" data-home="contact">
      <div className="wrap w-narrow contact">
        <p className="eyebrow">{t.home_contact_eyebrow}</p>
        <h2 className="t-title">{headline}</h2>
        <Win title={t.contact_win_title} className="d-only contact-win">
          <pre>
            <span className="s">$</span> <Cmd cmd={fill(t.contact_cmd, vars)} />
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
