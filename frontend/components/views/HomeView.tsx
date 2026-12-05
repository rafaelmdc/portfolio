import type { BlogListItem, ProjectDetail, ProjectListItem, SiteBundle } from "@/lib/types";
import { buildTracks, fractionalYear } from "@/lib/genome";
import { pickWork } from "@/lib/home";
import NucleotideRain from "@/components/home/NucleotideRain";
import Hero from "@/components/home/Hero";
import GenomeBrowser from "@/components/home/GenomeBrowser";
import Flagship from "@/components/home/Flagship";
import Featured from "@/components/home/Featured";
import GitLog from "@/components/home/GitLog";
import Proof from "@/components/home/Proof";
import Contact from "@/components/home/Contact";
import History from "@/components/home/History";
import { textOf } from "@/lib/text-defaults";

/** The home page (board `Main2`), shared by the live page and the CMS preview.
    Every section without data is left out. */
export default function HomeView({
  bundle,
  projects,
  posts,
  flagshipDetail = null,
}: {
  bundle: SiteBundle;
  projects: ProjectListItem[];
  posts: BlogListItem[];
  /** Detail fields (problem, role, outcome, badges, cover) of the flagship. */
  flagshipDetail?: ProjectDetail | null;
}) {
  const { flagship, featured, rest } = pickWork(projects);
  const tracks = buildTracks(bundle, projects);
  const now = fractionalYear(new Date().toISOString());
  const fortunes = (bundle.fortunes ?? []).filter(Boolean);
  const latest = posts.slice(0, 3);
  const t = textOf(bundle);
  const moves = bundle.history ?? [];

  return (
    <main className="home">
      <div className="hero-band" data-home="hero">
        <NucleotideRain />
        <Hero bundle={bundle} />
        <section className="wrap genome">
          <GenomeBrowser tracks={tracks} now={now} tx={t} />
          {t.genome_hint ? <p className="note d-only gb-note">{t.genome_hint}</p> : null}
        </section>
      </div>
      {flagship ? (
        <Flagship project={flagship} detail={flagshipDetail?.id === flagship.id ? flagshipDetail : null} t={t} />
      ) : null}
      {featured.length ? <Featured featured={featured} rest={rest} t={t} /> : null}
      {moves.length ? (
        <History
          moves={moves}
          title={bundle.history_title || t.history_title}
          highlight={bundle.history_highlight ?? t.history_highlight}
          t={t}
        />
      ) : null}
      {latest.length || fortunes.length ? <GitLog posts={latest} fortunes={fortunes} t={t} /> : null}
      {bundle.awards.length ? <Proof awards={bundle.awards} t={t} /> : null}
      <Contact bundle={bundle} />
    </main>
  );
}
