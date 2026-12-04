import Link from "next/link";
import { getSiteBundle } from "@/lib/api";
import { textOf } from "@/lib/text-defaults";

export default async function NotFound() {
  const t = textOf(await getSiteBundle().catch(() => null));
  const [before, after] = t.error_404_body.split("{key}");
  return (
    <>
      <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center gap-4 px-7 text-center">
        <p className="font-mono text-[13px] tracking-[0.06em] text-primary">{t.error_404_code}</p>
        <h1 className="font-display text-[clamp(32px,6vw,56px)] font-medium">
          {t.error_404_title}
        </h1>
        <p className="max-w-md text-[15px] text-muted">
          {before}
          {after !== undefined ? (
            <>
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[12px]">
                ⌘K
              </kbd>
              {after}
            </>
          ) : null}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[11px] border border-primary bg-primary px-[18px] py-2.5 font-mono text-[13px] text-[var(--on-primary)] transition hover:-translate-y-0.5"
          >
            ← {t.error_home}
          </Link>
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 rounded-[11px] border border-border bg-surface px-[18px] py-2.5 font-mono text-[13px] transition hover:-translate-y-0.5"
          >
            {t.error_404_blog}
          </Link>
        </div>
      </main>
    </>
  );
}
