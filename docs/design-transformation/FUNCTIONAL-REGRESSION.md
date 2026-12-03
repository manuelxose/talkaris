# Functional Regression — Design Transformation

Status: IN PROGRESS · Scope: verify the visual migration did not alter application behavior.

## Change surface analysis

The transformation touched **no business logic**:

| Change | Files | Behavior risk |
|---|---|---|
| Token/surface retokenization (warm palette, dark theme, glass fallbacks, motion) | `apps/portal/src/styles.css` only | None — presentational |
| Theme preference store (new, additive) | `app/core/theme.store.ts` | None — reads/writes `localStorage['talkaris-theme']` only, SSR-guarded |
| Theme toggle button + `[attr.data-theme]` binding | `cockpit-shell.component.ts`, `admin-shell.component.ts` | Low — additive button, no routing/data changes |
| `meta theme-color` | `index.html` | None |

No API calls, guards, routes, forms, stores, or services were modified or mocked.
No dependencies added. No tests disabled or loosened.

## Verified

- `npm run test` (apps/portal): **12/12 pass** — includes `design-governance.test.ts` (no inline/component styles, `ck-input`/`ck-textarea` contract on auth+marketing forms, no legacy teal) and the SEO suite (canonical/hreflang/sitemap/robots unchanged).
- `npm run build` (apps/portal production): **green** after all fixes (final build, only benign esbuild cache warnings).
- Public routes render in the SSR server and were screenshotted in M07 (see VISUAL-QA.md).
- **Authenticated session verified** against the full local stack (Postgres in Docker, API :4101, portal :4103):
  - `POST /v1/auth/login` → 200, session cookie issued; cookie reused by the browser context for all 33 authenticated captures (every cockpit/admin route rendered real data — no 401 redirects), i.e. login + session persistence + navigation across all routes verified.
  - Theme toggle exercised at 390 px and 1440 px; `data-theme` light/dark captures correct.
- [x] Checklist items 1, 2 (login, session), 9 (theme cycle/persist) — verified.
- [~] Item 3 (tenant switching): single seeded tenant — selector rendered, switch not exercised.

## Not yet verified (honest status)

- [ ] **CRUD writes** (checklist items 4–8): create/edit/delete bots, sources, keys, webhooks, members, admin approvals — read paths verified via captures; write paths not exercised (seeded DB kept read-only to preserve QA evidence).
- [ ] Widget embedding on a third-party page.
- [ ] Screen-reader and full keyboard pass on cockpit routes.

## Checklist for the authenticated pass

1. Login → lands on `/app/dashboard`; logout returns to `/login`.
2. Session survives reload (cookie auth).
3. Tenant selector switches workspace; data re-scopes.
4. Bots: list → create → edit → deployments; embed snippet copy.
5. Knowledge: add source → sync → documents list → ingestion jobs.
6. Conversations: list → detail (messages, citations).
7. Settings: members/api-keys/webhooks/notifications CRUD.
8. Admin: requests approve/reject, tenants/users create, platform settings save.
9. Theme toggle cycles system→light→dark and persists across reload.

## Security notes

- Authentication, authorization, tenant isolation and API contracts untouched.
- No secrets in repo changes; `.env` handling unchanged.
