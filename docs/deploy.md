# Deployment (headless: Wagtail backend + Next.js frontend)

Two images, two Deployments. Argo CD watches the `Rafael-Homelab` repo and pulls
`latest` from DockerHub. **Do not edit the homelab repo until cutover** — this doc
is the reference for that final step.

## Images

| Component | Image | Build |
|-----------|-------|-------|
| Backend (Wagtail + API) | `hydrodog11/portfolio` | `make release` (root `Dockerfile`) |
| Frontend (Next.js) | `hydrodog11/portfolio-frontend` | `make frontend-release` (`frontend/Dockerfile`) |

The frontend image is a standalone Next.js server (`output: "standalone"`),
runs as non-root on **:8000** (override with `PORT`), and needs **no backend
access at build time** (all API-backed routes are `force-dynamic`, rendered at
request time). The backend image binds **:3000** by default (override with
`APP_PORT`). The frontend (public) takes the port the tunnel already targets.

## Runtime config

The frontend is the **only** public component. It proxies the browser-facing
backend paths through itself (`next.config.ts` `rewrites()`), so the backend can
stay **in-network only** — nothing on the Django/Wagtail side is exposed to the
public internet.

Frontend container env:

- `INTERNAL_API_URL` — in-cluster URL of the backend Service, used only for
  server-side (SSR) JSON fetches. e.g. `http://portfolio:3000`. **Not public.**
  (`WAGTAIL_API_URL` is still honoured as a fallback.)
- The backend's `DJANGO_ALLOWED_HOSTS` must include the host in
  `INTERNAL_API_URL` (the frontend proxy forwards `Host=target`), alongside the
  public domain — e.g. `rafael.duarte-correia.pt,portfolio`.

Proxied to the backend by the frontend (browser → frontend origin → backend):
`/api/*`, `/media/*`, `/documents/*`, `/resume/*`. Everything else on the
backend (notably `/cms/`) is **not** proxied — reach the CMS over LAN/VPN.

No CORS config needed — the browser only ever talks to the frontend origin.

### Instant refresh after an edit (optional, recommended)

The frontend caches CMS data for `API_REVALIDATE` seconds (300 by default), so
without this an edit can take five minutes to show. With it, Django tells the
frontend to drop its cache as soon as a page is published or site data
(Profile, Site text, CV, Uses, images) is saved.

Set the same long random secret on both sides:

- Frontend: `REVALIDATE_SECRET=<secret>`. It enables `POST /api/revalidate`
  (404 without it, 403 with a wrong secret).
- Backend: `REVALIDATE_SECRET=<secret>` and
  `FRONTEND_REVALIDATE_URL=http://<frontend-service>:8000/api/revalidate`
  (the in-cluster frontend URL; it does not need to be public).

Leave either unset and nothing changes: the 300-second window still applies.
A failed call is only logged; it never slows the admin.

## What the API exposes (already live on this branch)

- `/api/v2/pages/` — blog & portfolio pages (StreamField as JSON, image
  renditions embedded).
- `/api/v2/site/` — landing-page bundle (copy, site text, profile images, CV
  snippets, /uses, `has_research`).
- `/api/v2/images/`, `/cms/` (admin), `/resume/pdf/`, `/blog/feed/`, `/sitemap.xml`.

## Homelab change (the FINAL step — not yet done)

Add to the portfolio app manifests in `Rafael-Homelab/kubernetes/...`:

1. A **Deployment** for `hydrodog11/portfolio-frontend:latest`
   (containerPort 8000, env `INTERNAL_API_URL=http://portfolio:3000`).
2. A **Service** for the frontend targeting port 8000.
3. Move the **existing backend** to port **3000** (`APP_PORT=3000`,
   containerPort/probes/Service → 3000) and add the internal Service host to
   `DJANGO_ALLOWED_HOSTS`.
4. Repoint the **Cloudflare TunnelBinding** target from the backend to the
   frontend Service (`…/portfolio-frontend…:8000`). The backend Service stays
   cluster-internal (ClusterIP) — the frontend proxies `/api`, `/media`,
   `/documents`, `/resume` to it. Reach `/cms/` over LAN/VPN or a port-forward.

Scheduled publishing (a page's go-live / expiry time) needs no CronJob: the
backend container runs `manage.py run_scheduler` beside gunicorn, which calls
`publish_scheduled` every 5 minutes. With more than one backend replica, set
`RUN_SCHEDULER=0` on all but one (or on all, and add a CronJob running
`python manage.py publish_scheduled`).

Optionally schedule the CV refresh: a **CronJob** running
`python manage.py gen_cv` (daily or weekly) on the backend image keeps the
cached CV PDF fresh without relying on a visitor click.

Then let Argo sync. Verify, then retire the old monolith routing.

## Local full-stack smoke test

```sh
# backend
make dev-up-d                      # stack on :3000 (HOST_PORT)
docker compose -f docker-compose.dev.yml exec web python manage.py seed_demo

# frontend image
make frontend-build
docker run --rm --add-host=host.docker.internal:host-gateway \
  -e INTERNAL_API_URL=http://host.docker.internal:3000 \
  -p 3200:8000 hydrodog11/portfolio-frontend:latest
# → http://localhost:3200
```
