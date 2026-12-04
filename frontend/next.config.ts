import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for a small production Docker image.
  output: "standalone",

  // Keep trailing slashes: Django's /api/v2/site/ must reach the proxy intact.
  // Without this Next 308s it to /api/v2/site, which Django 301s back.
  skipTrailingSlashRedirect: true,

  // Wrap client-side route changes in document.startViewTransition so the
  // @view-transition cross-fade in globals.css actually fires on <Link> nav.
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
