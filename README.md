# Portfolio

Personal portfolio site built with Django and Wagtail. CV data such as education,
experience, skills, publications, grants, awards, languages, and site copy is
managed through Django admin; blog and portfolio project pages are managed
through Wagtail.

## Tech Stack

- **Backend:** Python 3.12, Django >=5.2,<6.0, Wagtail >=8.1.1,<9.0
- **Database:** PostgreSQL 16
- **Frontend:** Next.js 16 (App Router, React 19) in `frontend/`, a
  "full terminal" design; Django is headless for it (content API + CMS)
- **Content:** Wagtail StreamField blocks for rich text, images, embeds, code,
  callouts, galleries, sections, buttons, and PDF downloads
- **Runtime:** Gunicorn, Nginx, WhiteNoise, WeasyPrint
- **Container:** Docker and Docker Compose

## Docs

- [Architecture](docs/architecture.md) - app structure, models, URL routing, block types
- [Maintainability](docs/maintainability.md) - patterns to follow, upgrade notes, testing notes

## See it locally

```bash
cp .env.example .env     # first time only
make dev-seed            # stack up, migrate, load realistic data
make dev-preview         # the same, plus the Next dev server
```

`make dev-preview` prints the URLs: the site on http://localhost:8000 and the
CMS on http://localhost:$HOST_PORT/cms/ (HOST_PORT from `.env`). Run
`make createsuperuser` once to log into the CMS. `make local-down` stops it all.

The seed (`manage.py seed_dev`) is idempotent and dev-only. By default it loads
the real CV data plus board-derived projects and posts. To see the **real live
content** instead: in the live CMS admin open **Content bundle**, download the
zip, save it as `content-bundle.zip` in the repo root, and run `make dev-seed`.
The pages, images and documents are imported and the new design fields are
filled in only where the bundle left them empty.

## Local Development

### Docker

Prerequisites: Docker and Docker Compose.

```bash
cp .env.example .env
docker compose -f docker-compose.dev.yml up --build
```

With the example environment, the backend (headless API + CMS) is available at
`http://localhost:3000`. Use `HOST_PORT` in `.env` to change the host port.
Wagtail admin is at `/cms/`; Django admin is at `/admin/`. The public site is
the Next.js frontend (`frontend/`, defaults to `http://localhost:8000`), which
proxies the API/media to the backend. `make local-up` starts the backend and
the frontend dev server together; or run the frontend on its own:

```bash
cd frontend
npm install
INTERNAL_API_URL=http://localhost:3000 npm run dev   # http://localhost:8000
```

On first run, create an admin user:

```bash
docker compose -f docker-compose.dev.yml exec web python manage.py createsuperuser
```

Common Makefile shortcuts:

```bash
make dev-up          # start the dev stack
make dev-up-build    # rebuild and start the dev stack
make dev-up-d        # start in the background
make dev-logs        # follow web logs
make dev-shell       # shell into the web container
make migrate         # run migrations in the web container
make migrations      # create migrations in the web container
make createsuperuser # create a Django admin user
```

### Without Docker

Prerequisites: Python 3.12, PostgreSQL, and the system libraries required by
Pillow and WeasyPrint. The Dockerfile lists the Debian packages used by the
container.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

`manage.py` defaults to `portfolio.settings.dev`. The dev settings expect
PostgreSQL on `localhost:5432` unless `POSTGRES_*` environment variables are
set.

## Content Management

- `/admin/` manages CV data, site copy, site assets, publications, grants,
  awards, languages, and skills.
- `/cms/` manages Wagtail pages for blog posts and portfolio projects.
- `/resume/` renders the HTML CV.
- `/resume/pdf/` generates a downloadable PDF with WeasyPrint.
- `/blog/feed/` and `/blog/feed/atom/` expose RSS and Atom feeds.
- `/sitemap.xml` and `/robots.txt` are served by Django.

Useful sync commands:

```bash
python manage.py sync_orcid --orcid-id 0000-0001-2345-6789
python manage.py sync_orcid --dry-run
python manage.py sync_citations --dry-run
```

`sync_orcid` can also read `ORCID_ID` and `ORCID_HIGHLIGHT_NAME` from the
environment.

## Environment Variables

| Variable | Description |
|---|---|
| `DJANGO_SETTINGS_MODULE` | `portfolio.settings.dev` or `portfolio.settings.prod`; the Docker image defaults to prod |
| `DJANGO_SECRET_KEY` | Required in production |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated host names for production |
| `CSRF_TRUSTED_ORIGINS` | Comma-separated trusted origins, for example `https://example.com` |
| `WAGTAIL_BASE_URL` | Public base URL used by Wagtail admin and generated links |
| `POSTGRES_HOST` | Database host; compose sets this to `db` |
| `POSTGRES_PORT` | Database port; defaults to `5432` |
| `POSTGRES_DB` | Database name |
| `POSTGRES_USER` | Database user |
| `POSTGRES_PASSWORD` | Database password |
| `APP_HOST` | Gunicorn bind host inside the container; defaults to `0.0.0.0` |
| `APP_PORT` | Gunicorn bind port inside the container; keep at `8000` unless `nginx/default.conf` is updated too |
| `HOST_PORT` | Development host port mapped to Nginx; defaults to `8000` in `.env.example` |
| `IMAGE_TAG` | Production compose image tag; defaults to `latest` |
| `ORCID_ID` | Optional public ORCID iD for `sync_orcid` |
| `ORCID_HIGHLIGHT_NAME` | Optional author name to bold in publication lists |

Use `.env.example` for local Docker development and `.env.prod.example` for
production compose deployments. Do not commit real `.env` or `.env.prod` files.

## Deployment

### Image Publishing

Pushing to `main` triggers `.github/workflows/docker-publish.yml`, which builds
and pushes:

- `hydrodog11/portfolio:latest`
- `hydrodog11/portfolio:<github-sha>`

Required GitHub Actions secrets:

| Secret | Value |
|---|---|
| `DOCKERHUB_USERNAME` | Docker Hub username |
| `DOCKERHUB_TOKEN` | Docker Hub access token |

To build and push manually from the current checkout:

```bash
make release
```

The manual Makefile release publishes:

- `hydrodog11/portfolio:latest`
- `hydrodog11/portfolio:<short-git-sha>`

### Deploy order for the terminal redesign

The new frontend asks the Wagtail pages API for fields the previous backend does
not have, and that API answers **400** for an unknown field. So:

1. **Backend image first.** It runs `migrate` on start; wait until it is live and
   healthy.
2. Then roll out the new frontend image.

Use the **Recreate** strategy (or a single replica) for the backend: during a
rolling update an old pod would serve requests while the new pod migrates.
The migrations in this release are additive only. The two columns
`SiteContent.contact_headline` and `contact_note` are deprecated (their copy now
lives in Site text) but deliberately **kept**, so an old backend pod and a
rollback keep working. A follow-up release drops them; do not ship that until
this release is stable.

### Production Compose Smoke Test

```bash
cp .env.prod.example .env.prod
# fill in real values
make prod-up
```

`docker-compose.prod.yml` pulls `hydrodog11/portfolio:${IMAGE_TAG:-latest}`,
starts PostgreSQL, runs the app behind Nginx, and exposes HTTP on host port
`80`.

## Container Behavior

The image listens on internal port `8000` by default. At startup it runs:

1. `python manage.py migrate`
2. `python manage.py collectstatic --noinput`
3. `gunicorn portfolio.wsgi:application --bind ${APP_HOST}:${APP_PORT}`

Because migrations run automatically at app startup, single-replica deployments
are recommended unless migrations are coordinated externally.

Media uploads require persistent storage mounted at `/app/media` or an external
object store. Without persistent media storage, uploaded images and documents are
lost when the container is replaced.

TLS is expected to terminate outside the app, for example at Cloudflare or an
ingress proxy. Production settings trust `X-Forwarded-Proto` and enable secure
cookies and HSTS.

## Tests

### Backend

Run tests inside the Docker dev stack:

```bash
docker compose -f docker-compose.dev.yml exec web python manage.py test
```

Or, with a local Python/PostgreSQL setup:

```bash
python manage.py test
```

### Frontend

From `frontend/` (no backend needed: the end-to-end tests run a production
build against a mock content API, `tests/e2e/mock-api.mjs`):

```bash
npm install
npm test               # Vitest unit tests (tests/unit/)
npm run lint           # ESLint
npm run build          # production build (also type-checks)
npm run test:e2e       # Playwright: desktop + phone projects and the serial fixture-set projects
npm run test:visual    # full-page screenshots of every route, dark and light, into test-results/visual/
```

The Playwright config starts its own servers on ports 3100–3103 (two `next
start` + mock pairs; `reuseExistingServer` is off, so free the ports first).
If Playwright's own browser build is not downloaded, point it at an installed
Chromium:

```bash
PW_CHROMIUM=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run test:e2e
```

Chromium aborts in-flight requests with `net::ERR_NETWORK_CHANGED` whenever
the host's network changes, and Docker containers starting or stopping (one
restarting in a loop, say) count: a JS chunk that is aborted that way means a
page that never hydrates, and the test fails with "page never hydrated" and
the aborted request. To keep a run clear of the host's network, run it in its
own network namespace with [pasta](https://passt.top) (the servers start
inside it too):

```bash
pasta --config-net -- sh -c 'npm run test:e2e'
```

See [Architecture → Frontend → Tests](docs/architecture.md#tests) for the
fixture sets and how the projects are laid out.
