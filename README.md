# Talkaris Platform

Talkaris is a decoupled conversational AI platform with an Angular SSR portal, a Node/Express API, an embeddable widget and a multi-tenant operating model.

## Current map

- `apps/chat-api`: public API, auth, tenant console endpoints and superadmin endpoints.
- `apps/portal`: Angular SSR portal for public marketing pages, access flows, tenant console and superadmin.
- `apps/widget`: embeddable iframe widget and async loader.
- `apps/ingest-worker`: ingestion worker for sitemap, HTML, PDF and markdown sources.
- `apps/ops-cli`: operational CLI for tenants, projects, sources, ingestions and analytics.
- `packages/core`: shared types and utilities.
- `infra`: Docker Compose, Cloudflare cutover script and Nginx template for `talkaris.com`.

## Product status

Status baseline: **March 10, 2026**.

The repository already includes:

- multi-tenant data model with `tenants`, `projects`, `users`, `tenant_memberships`, `platform_settings` and `access_requests`,
- cookie-based auth for the portal,
- Talkaris public branding defaults and demo project bootstrap,
- bilingual public routes for SEO (`es` at root, `en` under `/en`),
- SSR SEO layer with canonical, `hreflang`, JSON-LD, `robots.txt` and `sitemap.xml`,
- widget compatibility for `window.TalkarisWidgetConfig` plus legacy aliases,
- deployment templates for `talkaris.com` behind Cloudflare.

## Local setup

Prerequisites: Node.js 20+ and Docker (Docker is only used to provision PostgreSQL when no local Postgres is reachable).

One command starts everything — Postgres, migrations and all four dev servers with hot reload:

```bash
npm run dev
```

It is platform-agnostic (Windows and Linux). On first run it also:

- installs dependencies if `node_modules` is missing,
- creates `.env` files from the `.env.example` templates,
- starts PostgreSQL via Docker Compose only when a Postgres is not already reachable at the `DATABASE_URL` in `apps/chat-api/.env`, so a native or remote Postgres works too.

### Specific commands

Private uploaded documents require a dedicated `INGEST_SERVICE_SECRET` of at least 32 characters, set to the same random value in the API and worker environments. Keep it distinct from `JWT_SECRET` and user passwords. Set `INGEST_API_ORIGIN` on the worker to the trusted API origin, for example `http://127.0.0.1:4101` for native development or `http://chat-api:4101` inside the Compose network. This origin is configuration, never taken from a document URL; use TLS when traffic crosses an untrusted network. If either setting is missing, private uploads cannot be ingested. Public logos remain anonymous; document originals require a tenant session.

```bash
npm run dev:api      # chat API, hot reload
npm run dev:portal   # portal, http://localhost:4103
npm run dev:widget   # widget, http://localhost:4102
npm run dev:ingest   # ingest worker, hot reload
npm run migrate -w @tecnoria-chat/chat-api
```

### Bootstrap demo data (optional)

```bash
npm run cli -- create-tenant --slug platform-default --name "Talkaris Platform"
npm run cli -- seed-talkaris --tenant platform-default
```

Private uploaded documents require a dedicated `INGEST_SERVICE_SECRET` of at least 32 characters, set to the same random value in the API and worker environments. Keep it distinct from `JWT_SECRET` and user passwords. Set `INGEST_API_ORIGIN` on the worker to the trusted API origin, for example `http://127.0.0.1:4101` for native development or `http://chat-api:4101` inside the Compose network. This origin is configuration, never taken from a document URL; use TLS when traffic crosses an untrusted network. If either setting is missing, private uploads cannot be ingested. Public logos remain anonymous; document originals require a tenant session.

## Local URLs

- Portal: `http://localhost:4103`
- Portal health: `http://localhost:4103/health`
- `robots.txt`: `http://localhost:4103/robots.txt`
- `sitemap.xml`: `http://localhost:4103/sitemap.xml`
- API: `http://localhost:4101/health`
- Widget loader: `http://localhost:4102/embed.js`

## Main commands

```bash
npm run dev
npm run build
npm run test
npm run dev:api
npm run dev:portal
npm run dev:widget
npm run dev:ingest
npm run cli -- seed-talkaris --tenant platform-default
npm run cli -- create-project --tenant demo --key demo --name "Demo Project"
npm run cli -- upsert-source --project demo --kind sitemap --entry https://talkaris.com/sitemap.xml
npm run cli -- analytics-summary --project demo
```

## Production target

- Public site: `https://talkaris.com/`
- API: `https://talkaris.com/api/*`
- Widget: `https://talkaris.com/widget/*`
- Canonical host: `https://talkaris.com`
- Alias: `https://www.talkaris.com` -> `301` to apex

## SEO public routes

- Spanish: `/`, `/funcionalidades`, `/integraciones`, `/casos-de-uso`, `/faq`
- English: `/en`, `/en/features`, `/en/integrations`, `/en/use-cases`, `/en/faq`
- Noindex conversion/private routes: `/solicitar-demo`, `/en/request-demo`, `/login`, `/reset-password`, `/app`, `/admin`

## Documentation

- `docs/OPERATIONS.md`
- `docs/PROJECT_STATUS.md`
- `docs/ROADMAP.md`
- `docs/ARCHITECTURE.md`
- `docs/API_CONTRACTS.md`
- `docs/DEPLOYMENT_PORTAL.md`
- `docs/TALKARIS_LAUNCH.md`

## Known constraints

- Internal workspace and database identifiers still use `tecnoria-chat` naming to avoid risky churn.
- SMTP must be provisioned outside the repo for `hello@talkaris.com`.
- Public marketing content is versioned in the portal source; there is no CMS in this phase.
