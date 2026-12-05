import type { Metadata } from "next";
import { ViewTransition } from "react";
import Script from "next/script";
import localFont from "next/font/local";
import "./globals.css";
import CommandPalette from "@/components/CommandPalette";
import { TmuxBar, PhoneBar } from "@/components/chrome/TmuxBar";
import VimFooter from "@/components/chrome/VimFooter";
import Rails from "@/components/chrome/Rails";
import Dock from "@/components/chrome/Dock";
import BootScreen from "@/components/chrome/BootScreen";
import IntroGate from "@/components/chrome/IntroGate";
import ThemeSync from "@/components/chrome/ThemeSync";
import { introScript } from "@/lib/intro";
import { getSiteBundle } from "@/lib/api";
import { textOf } from "@/lib/text-defaults";
import { TextProvider } from "@/components/TextContext";


// Privacy-friendly analytics (self-hosted Umami). Plain (non-public) env vars
// so they're read at request time on the server — NEXT_PUBLIC_* would be frozen
// into the image at build time and ignored at runtime. No-op until both are set
// on the deployment, so it stays out of the way in dev/preview.
const UMAMI_SRC = process.env.UMAMI_SRC;
const UMAMI_WEBSITE_ID = process.env.UMAMI_WEBSITE_ID;

// Self-hosted (OFL, licences beside the files in app/fonts/): the build never
// needs the network. Latin subset, variable weight, as Google served them.
// next/font/local names the family after the constant: `Geist` keeps the old
// "Geist" family, `JetBrainsMono` the closest a name without a space gets.
const Geist = localFont({
  src: "./fonts/Geist-latin-wght.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});
const JetBrainsMono = localFont({
  src: "./fonts/JetBrainsMono-latin-wght.woff2",
  variable: "--font-jetbrains",
  weight: "400 700",
  display: "swap",
});

// Public site origin — used to make OG/sitemap URLs absolute (social scrapers
// need full URLs). Set SITE_URL in the frontend deployment; defaults to local.
const SITE_URL = process.env.SITE_URL || "http://localhost:8000";

export async function generateMetadata(): Promise<Metadata> {
  const t = textOf(await getSiteBundle().catch(() => null));
  const template = t.site_title_template.includes("{title}")
    ? t.site_title_template.replace("{title}", "%s")
    : "%s";
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.site_title, template },
    description: t.site_description,
    openGraph: {
      type: "website",
      siteName: t.site_name,
      title: t.preview_title || t.site_title,
      description: t.site_description,
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: t.twitter_title || t.preview_title || t.site_title,
      description: t.twitter_description || t.site_description,
    },
    alternates: {
      types: { "application/rss+xml": "/blog/feed.xml" },
    },
  };
}

// Set the theme before paint to avoid a flash of the wrong palette, and mark
// `html[data-js]` so CSS can tell a scripted page from a no-JS one.
const themeScript = `
document.documentElement.dataset.js = '';
// If React has not hydrated after 8s (a failed chunk, say), mark the page
// stalled so images the art-first fade is holding back show anyway.
setTimeout(function () {
  var d = document.documentElement.dataset;
  if (!('hydrated' in d)) d.stalled = '';
}, 8000);
(function () {
  try {
    var t = localStorage.getItem('theme');
    if (!t) t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const bundle = await getSiteBundle().catch((err) => {
    // Footer links degrade to the static set; don't fail the page over them.
    console.error("layout: site bundle unavailable for the footer", err);
    return null;
  });
  const text = textOf(bundle);
  return (
    <html
      lang="en"
      className={`${Geist.variable} ${JetBrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
      </head>
      <body>
        <div className="site">
          <a className="skip" href="#main">{text.skip_link}</a>
          <TmuxBar text={text} />
          <span id="main" tabIndex={-1} className="main-anchor" />
          <TextProvider text={text}>
            <ViewTransition default="page">{children}</ViewTransition>
          </TextProvider>
          <VimFooter bundle={bundle} />
        </div>
        <Rails />
        <BootScreen text={text} />
        <IntroGate />
        <ThemeSync />
        <PhoneBar text={text} />
        <Dock text={text} />
        <CommandPalette text={text} />
        {UMAMI_SRC && UMAMI_WEBSITE_ID && (
          <Script src={UMAMI_SRC} data-website-id={UMAMI_WEBSITE_ID} strategy="afterInteractive" />
        )}
      </body>
    </html>
  );
}
