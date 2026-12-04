import Link from "next/link";
import { getSiteBundle } from "@/lib/api";
import { textOf } from "@/lib/text-defaults";
import MissingPath from "@/components/chrome/MissingPath";

export default async function NotFound() {
  const t = textOf(await getSiteBundle().catch(() => null));
  const [before, after] = t.error_404_body.split("{key}");
  return (
    <main className="home nf">
      <section className="sec">
        <div className="wrap">
          <MissingPath cmd={t.error_404_cmd} err={t.error_404_err} />
          <p className="eyebrow nf-code">{t.error_404_code}</p>
          <h1 className="t-hero nf-title">{t.error_404_title}</h1>
          <p className="t-lede nf-body">
            {before}
            {after !== undefined ? (
              <>
                <kbd className="nf-key">⌘K</kbd>
                {after}
              </>
            ) : null}
          </p>
          <div className="hero-cmds nf-cmds">
            <Link className="btn" href="/">← {t.error_home}</Link>
            <Link className="btn-ghost" href="/blog">{t.error_404_blog}</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
