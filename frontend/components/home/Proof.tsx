import type { Award } from "@/lib/types";
import type { SiteText } from "@/lib/text-defaults";

/** Recognition, one line (a swipe row on phones; focusable so the keyboard can scroll it). */
export default function Proof({ awards, t }: { awards: Award[]; t: SiteText }) {
  return (
    <section className="sec proof" id="proof" data-home="proof">
      <div
        className="wrap w-wide swipe-row proof-row"
        tabIndex={0}
        role="region"
        aria-label={t.home_proof_label}
      >
        <span className="meta">{t.home_proof_label}</span>
        {awards.map((a) => (
          <span key={`${a.title}-${a.year ?? ""}`} className="proof-i">
            <span className="proof-a">{a.title}</span>
            {a.issuer ? <span className="meta">{a.issuer}</span> : null}
          </span>
        ))}
      </div>
    </section>
  );
}
