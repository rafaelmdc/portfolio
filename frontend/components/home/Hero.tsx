import Link from "next/link";
import type { CSSProperties } from "react";
import type { SiteBundle } from "@/lib/types";
import { mediaUrl } from "@/lib/api";
import { portugalMap } from "@/lib/home";
import Typed from "@/components/term/Typed";
import HoverCard from "@/components/term/HoverCard";
import AsciiImage from "@/components/term/AsciiImage";

const MAP = portugalMap();
const rise = (rd: number) => ({ "--rd": `${rd}s` }) as CSSProperties;

/** The portrait as ASCII, resolving to the photo (art from the image itself,
    so it matches whatever portrait the CMS holds). */
function Portrait({ bundle, cols }: { bundle: SiteBundle; cols: number }) {
  const img = bundle.images.home_profile;
  const name = bundle.contact.full_name || "Rafael Correia";
  return (
    <AsciiImage
      src={img?.url}
      lqip={img?.url}
      alt={img?.alt || name}
      width={img?.width || 526}
      height={img?.height || 526}
      cols={cols}
    />
  );
}

function SpeciesCard() {
  return (
    <HoverCard
      label={
        <>
          species: <span style={{ color: "#5fd39a" }}>Homo sapiens</span>
        </>
      }
    >
      <span className="pop-head">
        <span>
          NCBI:txid<span style={{ color: "#f2b35b" }}>9606</span>
        </span>
        <span>taxonomy</span>
      </span>
      <span className="pop-grid">
        <span className="pop-fig" aria-hidden="true">{"  o\n /|\\\n / \\"}</span>
        <span className="pop-col">
          <span className="pop-sp">Homo sapiens</span>
          <span>Linnaeus, 1758</span>
        </span>
      </span>
      <span className="pop-line">
        Eukaryota › Metazoa › Chordata › Mammalia › Primates › Hominidae ›{" "}
        <span style={{ color: "#e8e8f0" }}>Homo</span>
      </span>
      <span className="pop-kv">
        <span style={{ color: "#7aa2ff" }}>genome</span>
        <span>GRCh38 · ~3.1 Gb · 2n = 46</span>
        <span style={{ color: "#7aa2ff" }}>specimen</span>
        <span>n = 1 · rafael · biologist, coder</span>
      </span>
    </HoverCard>
  );
}

function LocationCard({ location }: { location: string }) {
  const { dots, porto, lisbon } = MAP;
  return (
    <HoverCard align="right" label={<>loc: 41.15°N 8.61°W</>}>
      <span className="pop-head">
        <span>{location}</span>
        <span>WET · UTC+0</span>
      </span>
      <svg viewBox="0 0 120 210" className="pop-map" role="img" aria-label="Dot map of mainland Portugal with Porto marked">
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r="1.15" fill="#3a3d55" />
        ))}
        <circle cx={lisbon.x} cy={lisbon.y} r="2.4" fill="#7aa2ff" />
        <text x={lisbon.x + 6} y={lisbon.y} className="pop-map-l">Lisboa</text>
        <circle className="mpin" cx={porto.x} cy={porto.y} r="7" fill="rgba(167,139,250,.25)" />
        <circle cx={porto.x} cy={porto.y} r="3" fill="#a78bfa" />
        <text x={porto.x + 9} y={porto.y + 3} className="pop-map-p">Porto</text>
      </svg>
      <span className="pop-coord">41.1579°N · 8.6291°W</span>
    </HoverCard>
  );
}

/** whoami, the typed headline, a line about me, two commands; the portrait
    window (desktop) or a 76px avatar (phone). Text is all in the server HTML. */
export default function Hero({ bundle }: { bundle: SiteBundle }) {
  const { copy, contact } = bundle;
  const name = contact.full_name || "Rafael Correia";
  const handle = (name.split(/\s+/)[0] || "rafael").toLowerCase();
  const headline = copy.hero_headline || "I turn biological questions into reproducible code.";
  const location = bundle.location || "";
  const city = location.split(",")[0].trim();
  const role = contact.role_title || copy.hero_eyebrow;
  const img = bundle.images.home_profile;
  const cv = bundle.cv.enabled && bundle.cv.url ? bundle.cv.url : "/about";

  return (
    <section className="hero">
      <div className="wrap g2 hero-grid">
        <div className="hero-copy">
          <p className="prompt rise" style={rise(0)}>
            whoami{" "}
            <span style={{ color: "var(--ink)" }}>
              → {handle}
              {copy.hero_eyebrow ? <span className="d-only-i"> · {copy.hero_eyebrow}</span> : null}
            </span>
          </p>
          <div className="m-flex hero-me rise" style={rise(0.05)}>
            <div className="avatar">
              <Portrait bundle={bundle} cols={36} />
            </div>
            <span className="meta">
              {role ? <span style={{ color: "var(--ink)" }}>{role}</span> : null}
              {role ? <br /> : null}
              {city ? <>{city} · </> : null}
              <span style={{ color: "var(--nA)" }}>Homo sapiens</span>
            </span>
          </div>
          <Typed as="h1" text={headline} highlight={copy.hero_highlight || undefined} delay={3.5} className="t-hero" />
          <p className="t-lede rise" style={rise(0.15)}>
            Hi, I’m <strong>{name}</strong>.{copy.about_lead ? ` ${copy.about_lead}` : ""}
          </p>
          <div className="hero-cmds rise" style={rise(0.25)}>
            <Link className="btn" href="/portfolio">cd ~/work</Link>
            <a className="btn-ghost" href={mediaUrl(cv)}>cat cv.pdf</a>
          </div>
          {bundle.now?.text ? (
            <p className="meta hero-now d-only rise" style={rise(0.35)}>
              <span style={{ color: "var(--ink)" }}>Now</span> · {bundle.now.text}
            </p>
          ) : null}
        </div>
        <div className="win portrait d-only rise" style={rise(0.1)}>
          <div className="bar">
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <span className="portrait-name">{handle}.jpg</span>
            {img ? <span className="portrait-dim">{img.width} × {img.height} · RGB</span> : null}
          </div>
          <div className="portrait-img">
            <Portrait bundle={bundle} cols={72} />
          </div>
          <div className="portrait-foot">
            <SpeciesCard />
            {location ? <LocationCard location={location} /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
