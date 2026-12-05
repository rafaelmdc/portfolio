import Link from "next/link";
import type { HistoryMove } from "@/lib/types";
import type { SiteText } from "@/lib/text-defaults";
import Typed from "@/components/term/Typed";

// The three moves are bio, violet, comp; further moves repeat the cycle.
const RULES = ["var(--c-bio)", "var(--primary)", "var(--c-comp)"];

/** `history`: the moves from the CMS in a row, with two margin notes and a link
    to the full timeline. Left out when there are no moves. */
export default function History({
  moves,
  title,
  highlight,
  t,
}: {
  moves: HistoryMove[];
  title: string;
  highlight: string;
  t: SiteText;
}) {
  const notes = [t.history_note_1, t.history_note_2].filter(Boolean);
  return (
    <section className="sec" data-home="history">
      <div className="wrap w-mid">
        <p className="eyebrow">{t.history_eyebrow}</p>
        <div className="doc">
          <div>
            <Typed
              as="h2"
              className="t-section history-title"
              text={title}
              highlight={highlight || undefined}
            />
            <div className="g3 history-moves">
              {moves.map((m, i) => (
                <div key={`${m.years}-${m.title}-${i}`} className="move" style={{ borderTopColor: RULES[i % RULES.length] }}>
                  <span className="meta">{m.years}</span>
                  <h3 className="t-sub">{m.title}</h3>
                  <div className="t-small" dangerouslySetInnerHTML={{ __html: m.body_html }} />
                </div>
              ))}
            </div>
          </div>
          <div className="margin history-margin">
            {notes.map((n) => (
              <p key={n} className="note">{n}</p>
            ))}
            {t.history_link ? (
              <Link href="/about" className="note history-link">{t.history_link} →</Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
