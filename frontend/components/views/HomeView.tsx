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

  return (
    <main className="home">
      <div className="hero-band" data-home="hero">
        <NucleotideRain />
        <Hero bundle={bundle} />
        <section className="wrap genome">
          <GenomeBrowser tracks={tracks} now={now} />
          <p className="note d-only gb-note">click a feature · tracks come from the CV in the CMS</p>
        </section>
      </div>
      {flagship ? (
        <Flagship project={flagship} detail={flagshipDetail?.id === flagship.id ? flagshipDetail : null} />
      ) : null}
      {featured.length ? <Featured featured={featured} rest={rest} /> : null}
      {latest.length || fortunes.length ? <GitLog posts={latest} fortunes={fortunes} /> : null}
      {bundle.awards.length ? <Proof awards={bundle.awards} /> : null}
      <Contact bundle={bundle} />
    </main>
  );
}
