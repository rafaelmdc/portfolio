import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for a small production Docker image.
  output: "standalone",

  // Keep trailing slashes: Django's /api/v2/site/ must reach the proxy intact.
  // Without this Next 308s it to /api/v2/site, which Django 301s back.
  skipTrailingSlashRedirect: true,

  // Lets React's <ViewTransition> run client-side route changes inside
  // document.startViewTransition. The @view-transition rule in globals.css
  // only covers full page loads; the page fade and the sliding tab marker
  // come from the <ViewTransition> wrappers in app/layout.tsx and TmuxBar.
  experimental: {
    viewTransition: true,
  },

  // Browser-facing backend paths (/api, /media, /documents, /resume) are
  // proxied to the in-cluster backend by Route Handlers (app/*/[...path]/route.ts),
  // NOT next.config rewrites — rewrite destinations are frozen at build time, so
  // they'd bake in localhost. Route Handlers read INTERNAL_API_URL at request
  // time. /cms and the rest of the Django surface are intentionally not proxied.
};

export default nextConfig;
