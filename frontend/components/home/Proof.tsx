import type { Award } from "@/lib/types";

/** Recognition, one line (a swipe row on phones). */
export default function Proof({ awards }: { awards: Award[] }) {
  return (
    <section className="sec proof" id="proof" data-home="proof">
      <div className="wrap w-wide swipe-row proof-row">
        <span className="meta">Recognition and places</span>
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
