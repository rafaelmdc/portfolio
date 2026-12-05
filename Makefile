IMAGE     := hydrodog11/portfolio
FE_IMAGE  := hydrodog11/portfolio-frontend
SHA   := $(shell git rev-parse --short HEAD)
DC    := docker compose -f docker-compose.dev.yml
MANAGE := $(DC) exec web python manage.py

# Full local stack
FE_DIR     := frontend
FE_PIDFILE := /tmp/portfolio-frontend.pid
FE_LOG     := /tmp/portfolio-frontend.log
FE_PORT    := 8000
# Backend nginx is published on HOST_PORT from .env (compose default: 3000).
BE_PORT    := $(or $(shell sed -n 's/^HOST_PORT=//p' .env 2>/dev/null | tail -1),3000)
# pnpm if installed, else the pinned version (matches package.json).
PNPM       := $(shell command -v pnpm >/dev/null 2>&1 && echo pnpm || echo npx -y pnpm@9.15.0)
BUNDLE     := content-bundle.zip

.PHONY: build push release \
        frontend-build frontend-push frontend-release \
        dev-up dev-up-build dev-up-d dev-down dev-logs dev-shell dev-restart \
        local-up local-up-build local-down dev-seed dev-preview local-logs frontend-dev frontend-stop \
        migrate migrations shell dbshell \
        createsuperuser \
        cv-test-pdf \
        content-export content-import content-publish \
        bundle-export bundle-import \
        prod-up prod-down prod-logs

# ── Docker image ────────────────────────────────────────────────
build:
	docker build -t $(IMAGE):$(SHA) -t $(IMAGE):latest .

push: build
	docker push $(IMAGE):$(SHA)
	docker push $(IMAGE):latest

release: push

# ── Frontend (Next.js) image ────────────────────────────────────
frontend-build:
	docker build -t $(FE_IMAGE):$(SHA) -t $(FE_IMAGE):latest ./frontend

frontend-push: frontend-build
	docker push $(FE_IMAGE):$(SHA)
	docker push $(FE_IMAGE):latest

frontend-release: frontend-push

# ── Dev environment ─────────────────────────────────────────────
dev-up:
	$(DC) up

dev-up-build:
	$(DC) up --build

dev-up-d:
	$(DC) up -d

dev-down:
	$(DC) down

dev-restart:
	$(DC) restart web

dev-logs:
	$(DC) logs -f web

dev-shell:
	$(DC) exec web /bin/bash

# ── Full local stack: backend containers + frontend dev server ──────
# `make local-up`  → db/web/nginx on :$(BE_PORT) + Next.js dev on :$(FE_PORT)
# `make local-down`→ stops the frontend and the whole compose stack
local-up: dev-up-d frontend-dev
	@echo ""
	@echo "  Site (frontend): http://localhost:$(FE_PORT)"
	@echo "  CMS  (backend):  http://localhost:$(BE_PORT)/cms/"
	@echo "  Frontend logs:   make local-logs   (file: $(FE_LOG))"

# `make dev-seed`   → stack up, migrate, load realistic data (seed_dev)
# `make dev-preview`→ dev-seed + frontend dev server, prints the URLs
# A content-bundle.zip in the repo root (downloaded from the live CMS admin,
# "Content bundle") is imported instead of the board-derived demo content.
dev-seed: dev-up-d
	@if [ -f $(BUNDLE) ]; then echo "Found $(BUNDLE): importing real content from it."; \
	else echo "No $(BUNDLE): using board-derived demo content."; fi
	@echo "Waiting for the backend..."
	@until $(DC) exec -T web python manage.py check >/dev/null 2>&1; do sleep 2; done
	$(DC) exec -T web python manage.py migrate
	$(DC) exec -T web python manage.py seed_dev

dev-preview: dev-seed frontend-dev
	@echo ""
	@echo "  Site (frontend): http://localhost:$(FE_PORT)"
	@echo "  CMS  (backend):  http://localhost:$(BE_PORT)/cms/"
	@echo "  No CMS login yet? Run: make createsuperuser"
	@echo "  Stop everything:  make local-down"

# Same but rebuilds the backend image first (use after dependency changes).
local-up-build: dev-up-build frontend-dev
	@echo ""
	@echo "  Site (frontend): http://localhost:$(FE_PORT)"
	@echo "  CMS  (backend):  http://localhost:$(BE_PORT)/cms/"

local-down: frontend-stop dev-down
	@echo "local stack down."

local-logs:
	@tail -f $(FE_LOG)

# Start the Next.js dev server detached, pointed at the backend. Idempotent:
# stops any prior instance first so ports don't collide. setsid runs it in its
# own process group so frontend-stop can kill the whole pnpm→next→next-server
# tree at once.
frontend-dev: frontend-stop
	@if [ ! -d $(FE_DIR)/node_modules ]; then echo "Installing frontend dependencies..."; \
		cd $(FE_DIR) && $(PNPM) install --frozen-lockfile; fi
	@( cd $(FE_DIR) && INTERNAL_API_URL=http://localhost:$(BE_PORT) PORT=$(FE_PORT) \
		setsid $(PNPM) dev > $(FE_LOG) 2>&1 < /dev/null ) > /dev/null 2>&1 & echo $$! > $(FE_PIDFILE)
	@sleep 1; echo "frontend dev started (pgid $$(cat $(FE_PIDFILE))) on :$(FE_PORT)"

frontend-stop:
	-@if [ -f $(FE_PIDFILE) ]; then kill -- -$$(cat $(FE_PIDFILE)) 2>/dev/null; rm -f $(FE_PIDFILE); fi
	-@pkill -f "next dev -p $(FE_PORT)" 2>/dev/null
	@echo "frontend dev stopped."

# ── Django management ────────────────────────────────────────────
migrate:
	$(MANAGE) migrate

migrations:
	$(MANAGE) makemigrations

shell:
	$(MANAGE) shell

dbshell:
	$(MANAGE) dbshell

createsuperuser:
	$(MANAGE) createsuperuser

cv-test-pdf:
	$(MANAGE) gen_test_cv --output /app/test_cv.pdf
	@echo "→ test_cv.pdf written to repo root"

# ── Content sync (Wagtail pages ⇄ content/*.json) ───────────────
# export writes via the bind mount as the container's user; chown the files
# back to the host user afterwards so they stay editable.
content-export:
	$(MANAGE) export_content
	$(DC) exec web chown -R $(shell id -u):$(shell id -g) /app/content

content-import:
	$(MANAGE) import_content

content-publish:
	$(MANAGE) import_content --publish

# Zip bundle incl. images/documents (same as the admin Content bundle page).
bundle-export:
	$(MANAGE) export_bundle -o /app/content-bundle.zip
	$(DC) exec web chown $(shell id -u):$(shell id -g) /app/content-bundle.zip
	@echo "→ content-bundle.zip written to repo root"

bundle-import:
	$(MANAGE) import_bundle /app/content-bundle.zip

# ── Production ──────────────────────────────────────────────────
prod-up:
	docker compose -f docker-compose.prod.yml pull
	docker compose -f docker-compose.prod.yml up -d

prod-down:
	docker compose -f docker-compose.prod.yml down

prod-logs:
	docker compose -f docker-compose.prod.yml logs -f web
