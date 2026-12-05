import type { CSSProperties } from "react";
import { rainColumns } from "@/lib/home";

const COLUMNS = rainColumns();

/** Columns of A/C/G/T falling behind the hero, faded in from the right and out
    towards the bottom. Decorative: hidden from AT, still under reduced motion,
    faint on phones. */
export default function NucleotideRain() {
  return (
    <div className="rain" aria-hidden="true">
      {COLUMNS.map((c, i) => (
        <span
          key={i}
          className="rcol"
          style={
            {
              left: c.x,
              color: c.color,
              opacity: c.o,
              animationDuration: c.d,
              animationDelay: c.dl,
            } as CSSProperties
          }
        >
          {c.t}
        </span>
      ))}
    </div>
  );
}
