import Link from "next/link";
import type { CSSProperties } from "react";
import type { SiteBundle } from "@/lib/types";
import { mediaUrl } from "@/lib/api";
import { portugalMap, inPortugal, coordLabel } from "@/lib/home";
import { textOf, type SiteText } from "@/lib/text-defaults";
import Typed from "@/components/term/Typed";
import HoverCard from "@/components/term/HoverCard";
import AsciiImage from "@/components/term/AsciiImage";

const MAP = portugalMap();
const rise = (rd: number) => ({ "--rd": `${rd}s` }) as CSSProperties;

/** The portrait as ASCII, resolving to the photo (art from the small rendition,
    so it matches whatever portrait the CMS holds and stays cheap to decode). */
function Portrait({ bundle, cols }: { bundle: SiteBundle; cols: number }) {
  const img = bundle.images.home_profile;
  return (
    <AsciiImage
      src={img?.url}
      lqip={img?.thumb ?? img?.url}
      alt={img?.alt || bundle.contact.full_name}
      width={img?.width || 526}
      height={img?.height || 526}
      cols={cols}
    />
  );
}

/** `compact` is the phone caption's form: just the name, no `species:` prefix. */
function SpeciesCard({ t, compact = false }: { t: SiteText; compact?: boolean }) {
  return (
    <HoverCard
      label={
        <>
          {compact ? null : <>{t.species_label} </>}
          <span style={{ color: "var(--nA)" }}>{t.species_name}</span>
        </>
      }
    >
      <span className="pop-head">
        <span>
          {t.species_db}
          <span style={{ color: "var(--nG)" }}>{t.species_taxid}</span>
        </span>
        <span>{t.species_taxonomy_label}</span>
      </span>
      <span className="pop-grid">
        <span className="pop-fig" aria-hidden="true">{"  o\n /|\\\n / \\"}</span>
        <span className="pop-col">
          <span className="pop-sp">{t.species_name}</span>
          <span>{t.species_authority}</span>
        </span>
      </span>
      <span className="pop-line">
        {t.species_lineage} <span style={{ color: "var(--panel-ink)" }}>{t.species_genus}</span>
      </span>
      <span className="pop-kv">
        <span style={{ color: "var(--nC)" }}>{t.species_genome_label}</span>
        <span>{t.species_count}</span>
        <span style={{ color: "var(--nC)" }}>{t.species_specimen_label}</span>
        <span>{t.species_note}</span>
      </span>
    </HoverCard>
  );
}

/** The location card: the label, and a dot map whose pin sits at lat/lon
    (hidden outside mainland Portugal, the label stays). */
function LocationCard({ t, compact }: { t: SiteText; compact?: string }) {
  const { dots, project, lisbon } = MAP;
  const { location_lat: lat, location_lon: lon, location_label: label } = t;
  const place = label.split(",")[0].trim();
  const pin = inPortugal(lat, lon) ? project(lat as number, lon as number) : null;
  const here = lat != null && lon != null;
  const compass = { n: t.compass_n, s: t.compass_s, e: t.compass_e, w: t.compass_w };
  return (
    <HoverCard align={compact ? "left" : "right"} label={compact ? compact : <>{t.location_prefix} {here ? coordLabel(lat, lon, 2, " ", compass) : label}</>}>
      <span className="pop-head">
        <span>{label}</span>
        <span>{t.location_tz}</span>
      </span>
      <svg viewBox="0 0 120 210" className="pop-map" role="img" aria-label={t.location_map_alt}>
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r="1.15" fill="var(--panel-dot)" />
        ))}
        <circle cx={lisbon.x} cy={lisbon.y} r="2.4" fill="var(--nC)" />
        <text x={lisbon.x + 6} y={lisbon.y} className="pop-map-l">{t.location_map_other}</text>
        {pin ? (
          <>
            <circle className="mpin" cx={pin.x} cy={pin.y} r="7" fill="rgba(167,139,250,.25)" />
            <circle cx={pin.x} cy={pin.y} r="3" fill="var(--primary)" />
            <text x={pin.x + 9} y={pin.y + 3} className="pop-map-p">{place}</text>
          </>
        ) : null}
      </svg>
      {here ? <span className="pop-coord">{coordLabel(lat, lon, 4, " · ", compass)}</span> : null}
    </HoverCard>
  );
}

/** whoami, the typed headline, a line about me, two commands; the portrait
    window (desktop) or a 76px avatar (phone). Text is all in the server HTML. */
export default function Hero({ bundle }: { bundle: SiteBundle }) {
  const { copy, contact } = bundle;
  const t = textOf(bundle);
  const name = contact.full_name;
  const handle = (name.split(/\s+/)[0] || t.site_handle).toLowerCase();
  const headline = copy.hero_headline;
  const location = bundle.location || "";
  const city = location.split(",")[0].trim();
  const role = contact.role_title || copy.hero_eyebrow;
  const img = bundle.images.home_profile;
  const cv = bundle.cv.enabled && bundle.cv.url ? bundle.cv.url : "";

  return (
    <section className="hero">
      <div className="wrap g2 hero-grid">
        <div className="hero-copy">
          <p className="prompt rise" style={rise(0)}>
            {t.hero_whoami}{" "}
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
              {city ? <>{t.location_label ? <LocationCard t={t} compact={city} /> : city} · </> : null}
              <SpeciesCard t={t} compact />
            </span>
          </div>
          {headline ? (
            <Typed as="h1" text={headline} highlight={copy.hero_highlight || undefined} delay={3.5} className="t-hero" />
          ) : null}
          <p className="t-lede rise" style={rise(0.15)}>
            {name ? (
              <>
                {t.hero_greeting} <strong>{name}</strong>.
              </>
            ) : null}
            {copy.about_lead ? ` ${copy.about_lead}` : ""}
          </p>
          <div className="hero-cmds rise" style={rise(0.25)}>
            {copy.hero_cta_primary ? (
              <Link className="btn" href="/portfolio">{copy.hero_cta_primary}</Link>
            ) : null}
            {cv && copy.hero_cta_secondary ? (
              <a className="btn-ghost" href={mediaUrl(cv)}>{copy.hero_cta_secondary}</a>
            ) : null}
          </div>
          {bundle.now?.text ? (
            <p className="meta hero-now d-only rise" style={rise(0.35)}>
              <span style={{ color: "var(--ink)" }}>{t.hero_now_label}</span> · {bundle.now.text}
            </p>
          ) : null}
        </div>
        <div className="win portrait d-only rise" style={rise(0.1)}>
          <div className="bar">
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <span className="portrait-name">{handle}.jpg</span>
            {img ? <span className="portrait-dim">{img.width} × {img.height} · {t.hero_portrait_mode}</span> : null}
          </div>
          <div className="portrait-img">
            <Portrait bundle={bundle} cols={72} />
          </div>
          <div className="portrait-foot">
            <SpeciesCard t={t} />
            {t.location_label ? <LocationCard t={t} /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
