# UI Audit — Warm Ambient Liquid Glass Migration

> **Status:** Baseline inventory for the design-system transformation
> **New authority:** `design.md` (repo root) — Warm Ambient Liquid Glass (ivory/peach, primary `#795047`, light theme canonical, optional warm-dark)
> **Old authority:** `docs/talkaris-design-system.md` — indigo/violet glassmorphism, dark cockpit
> **Scope:** every user-facing surface that exists as code in `apps/portal/src/app` (verified against `apps/portal/src/app/app.routes.ts`) plus the embeddable widget. Screens listed only in `docs/talkaris-screen-map.md` without a component file are marked **NOT APPLICABLE**.

## 1. Global findings

| # | Finding | Evidence | Impact |
|---|---------|----------|--------|
| G1 | **Asset — single source of truth.** All styling lives in `apps/portal/src/styles.css` (5048 lines). The governance test forbids `style=""`, `[style.*]`, `styles: []`, `styleUrls` across `apps/portal/src/app`. | `apps/portal/src/design-governance.test.ts:25` | Retokenizing one file migrates the whole portal. Keep this rule. |
| G2 | **Asset — styling contract tests.** `design-governance.test.ts` also enforces `ck-input`/`ck-textarea` on auth/marketing form controls and bans legacy teal literals. | `design-governance.test.ts:50,90` | Extend with a rule banning legacy indigo/violet literals (`#6366f1`, `#8b5cf6`, `#4f46e5`, `#7c3aed`) once M01 lands. |
| G3 | **Two competing token layers.** Legacy cold block at `styles.css:1164` (`--ck-bg: #0f172a`, `--ck-accent: #8b5cf6`, `--ck-gold: #8b5cf6`). New "TALKARIS GLASS REPLATFORM" block at `styles.css:2650` already defines warm values (`--ck-primary: #795047` at `:2673`, muted plum `#7c5a8d`, warm shadows, `#f8f4ef` cockpit). Later rules win, so the file is **partially migrated** and internally contradictory. | `styles.css:1164`, `styles.css:2650-2706` | M01 must collapse both blocks into one canonical warm token layer. |
| G4 | **Surfaces.** `.ck-surface--marketing` (`styles.css:2767`) and `.ck-surface--cockpit` (`styles.css:2817`) both already resolve to the warm ivory light theme (`#f8f4ef`, ink `#292325`); the old dark-cockpit gradient literals (`#020617`, `#0f172a`, `#111c38`) still exist only in the dead-ish cockpit block and older sections. No `[data-theme="dark"]` warm-dark theme exists yet (design.md §3.2). | `styles.css:2740-2865` | Dark cockpit is gone by token override; verify no component still assumes dark. Add optional warm-dark. |
| G5 | **Hardcoded hex literals outside token definitions.** 114 hex occurrences in `styles.css`; ~48 are component-level literals, including `linear-gradient(135deg,#6366f1,#8b5cf6)` at `:1624` and `:1789`, widget-swatch chips at `:3277-3368`, `#8b5cf6` fallbacks at `:4773-4930`, and 32 `#fff`/`#ffffff` text/fill literals. | grep of `styles.css` | Replace with tokens; add governance rule (G2). |
| G6 | **Fonts.** `index.html:13` loads Manrope (body) + Outfit (headings). design.md §4.2 prefers **Inter / system sans**. | `apps/portal/src/index.html:13`, `styles.css:101` | Decide: adopt Inter or record Manrope/Outfit as the deliberate brand deviation. |
| G7 | **Meta theme-color** is `#0f172a` (old dark slate). | `index.html:8` | Change to `#F8F4EF` (light) or media-paired light/dark values. |
| G8 | **Motion** currently `0.16s`/`0.26s` + `cubic-bezier(.2,.8,.2,1)` at `:2660-2664` — already inside design.md §7 ranges. No global `prefers-reduced-motion` block found. | `styles.css:2660` | Add reduced-motion + contrast/transparency fallbacks per design.md §8. |
| G9 | **Glass fallbacks.** No `@supports not (backdrop-filter)` or `prefers-contrast`/`prefers-reduced-transparency` guards exist (only 7 `backdrop-filter` uses). | `styles.css` | Add per design.md §8 baseline. |
| G10 | **Orphan components.** `pages/superadmin-page.component.ts` and `pages/tenant-dashboard-page.component.ts` exist but are referenced by no route (replaced by `cockpit/admin/*` and `cockpit/dashboard`). | grep across `apps/portal/src` | Exclude from migration; recommend deletion in M03 cleanup. |

## 2. Screen inventory

Priorities: **P1** shells + auth + marketing · **P2** cockpit core · **P3** admin.

### 2.1 Public marketing — light surface (P1)

All use `shared/marketing-frame.component.ts` inside `.ck-surface--marketing`. Current classes: `ck-surface--marketing`, `marketing-shell`, `ck-input`, `hero-*`, `ck-card`, `ck-badge`, `ck-btn*`.

| Route(s) | Component file | Functionality | Issues vs design.md | Priority |
|---|---|---|---|---|
| `/`, `/en`, `/funcionalidades`, `/integraciones`, `/casos-de-uso`, `/faq` (+EN) | `pages/public-page.component.ts` (content from `content/public-site.ts`) | Home/features/integrations/use-cases/FAQ marketing pages, lead form | Hero gradient literals indigo/violet (`styles.css:1624,1789`); Outfit font vs Inter; warm palette now applied via late token layer but unverified visually | P1 |
| `/precios`, `/en/pricing` | `pages/pricing-page.component.ts` | Pricing tiers | Same palette-literal risk in CTA/highlight cards | P1 |
| `/clientes`, `/en/customers` | `pages/customers-page.component.ts` | Customer logos/testimonials | `testimonial-strip` uses `--ck-accent` fallbacks `#8b5cf6` (`:4796`) | P1 |
| `/blog`, `/blog/:slug` (+EN) | `pages/blog-list-page.component.ts`, `pages/blog-article-page.component.ts` | Blog index (search input, `ck-input`) and article | Long-form text must sit on `solid/protected`, not glass (design.md §5) | P1 |
| `/privacidad`, `/terminos` (+EN) | `pages/legal-page.component.ts` | Legal documents | Long text: protected surface required | P1 |
| `/solicitar-demo`, `/en/request-demo` | `pages/access-request-page.component.ts` | Demo-request form (`ck-input`, `ck-textarea` enforced) | Form on glass — verify contrast; primary CTA `#795047` | P1 |
| shared | `shared/logo-bar.component.ts`, `shared/marketing-frame.component.ts`, `shared/testimonial-strip.component.ts`, `shared/widget-demo.component.ts` | Header/footer frame, logo strip, testimonials, widget demo with color swatches | `ck-widget-swatch__chip--indigo/violet/aurora` hardcode indigo/violet gradients (`:3277-3368`) — swatch palette must be redefined for the warm system | P1 |

Responsive: marketing grids must hold at 320–430 px (single column, 20 px gutters) per design.md §9. A11y: hero text over gradient needs scrim or protected plate; form labels must be real labels.

### 2.2 Auth (P1)

| Route | Component | Functionality | Issues | Priority |
|---|---|---|---|---|
| `/login` | `pages/login-page.component.ts` | Email/password login (`login-shell`, `login-card`, `ck-input`) | Was dark cockpit surface; now warm light via override — verify card contrast, focus ring `#795047` | P1 |
| `/reset-password` | `pages/reset-password-page.component.ts` | Password reset request/confirm | Same as login | P1 |

### 2.3 Tenant cockpit `/app/*` — shell + core (P2)

Shell: `cockpit/shell/cockpit-shell.component.ts` (sidebar, topbar, `.ck-shell`, `.ck-surface--cockpit`).

| Route | Component | Functionality | Issues | Priority |
|---|---|---|---|---|
| `/app` shell | `cockpit/shell/cockpit-shell.component.ts` | Sidebar nav, topbar, outlet | Sidebar assumed dark glass historically; verify warm tokens, active-state pill, 44 px targets; no bottom-nav mobile pattern yet (design.md §6.8) | P1 (shell) |
| `/app/dashboard` | `cockpit/dashboard/dashboard.component.ts` | Workspace overview stats | Stat cards on glass; status badges must not rely on color alone | P2 |
| `/app/bots` | `cockpit/bots/bots-list.component.ts` | Bot list | Table/cards on protected surface | P2 |
| `/app/bots/new` | `cockpit/bots/bot-builder.component.ts` | Setup wizard | Multi-step form: inputs 52 px / radius 18 px per §6.7 | P2 |
| `/app/bots/:botKey` | `cockpit/bots/bot-studio.component.ts` | Bot studio config | Dense panels; check glass stacking ≤ 2 layers | P2 |
| `/app/bots/:botKey/test` | `cockpit/bots/bot-test.component.ts` | Chat playground | Chat bubbles need protected surface; accent = plum for AI | P2 |
| `/app/deployments` | `cockpit/bots/bot-deployments.component.ts` | Deployment list | Status badges text+icon | P2 |
| `/app/conversations` | `cockpit/conversations/conversations.component.ts` | History list | Data table → `solid/protected` | P2 |
| `/app/conversations/live` | `cockpit/conversations/handover-queue.component.ts` | Live handover queue | Real-time states; reduced-motion for queue updates | P2 |
| `/app/conversations/:id` | `cockpit/conversations/conversation-detail.component.ts` | Transcript detail | Long text → protected surface | P2 |
| `/app/knowledge`, `/documents`, `/ingestions`, `/schedules` | `cockpit/knowledge/knowledge-{sources,documents,ingestions,schedules}.component.ts` | Knowledge sources, docs, ingestion jobs, schedules | Ingestion progress/logs: sequential fade-in, plum accent; tables protected | P2 |
| `/app/analytics` | `cockpit/analytics/analytics.component.ts` | Metrics | Chart colors must move off indigo/violet to warm scale | P2 |
| `/app/channels` | `cockpit/channels/channels.component.ts` | Channel connections | Badge/status colors | P2 |
| `/app/leads` | `cockpit/leads/leads.component.ts` | Lead list | Table protected surface | P2 |
| `/app/developers` | `cockpit/developers/developers.component.ts` | API keys/embed snippets | Code blocks: monospace, protected surface | P2 |
| `/app/settings`, `/members`, `/api-keys`, `/webhooks`, `/notifications` | `cockpit/settings/{settings,members,api-keys,webhooks,notifications}.component.ts` | Workspace/member/key/webhook/notification settings | Forms per §6.7; danger actions `#b4463c` | P2 |

### 2.4 Superadmin cockpit `/admin/*` (P3)

Shell: `cockpit/admin/admin-shell.component.ts`.

| Route | Component | Functionality | Issues | Priority |
|---|---|---|---|---|
| `/admin/overview` | `cockpit/admin/admin-overview.component.ts` | Platform overview | Same token/surface issues as cockpit | P3 |
| `/admin/requests` | `cockpit/admin/admin-requests.component.ts` | Access-request approvals | Approve/reject buttons: primary vs danger semantics | P3 |
| `/admin/tenants` | `cockpit/admin/admin-tenants.component.ts` | Tenant list | Table protected surface | P3 |
| `/admin/users` | `cockpit/admin/admin-users.component.ts` | User list | Table protected surface | P3 |
| `/admin/platform` | `cockpit/admin/admin-platform.component.ts` | Platform settings | Forms per §6.7 | P3 |

### 2.5 Widget (third-party embed) — separate surface (P2)

| Entry | File | Functionality | Issues |
|---|---|---|---|
| `frame.html` (iframe) + `embed.js` loader | `apps/widget/public/frame.html` (1607 lines), `apps/widget/public/embed.js` | Chat widget running on customer sites | **Inline `<style>` by design** (self-contained; not governed by portal rules). Still on old palette: `--accent: #6366f1`, `--accent-alt: #8b5cf6`, dark slate surfaces `#0f172a`. Retokenize its `:root` to warm defaults (tenant-configurable accent must keep working). **Constraint: glass effects must stay cheap** — small fixed-size iframe on third-party pages; keep blur ≤ 12 px, no animated backdrop-filter, minimal shadow, honor `prefers-reduced-motion`. |

### 2.6 NOT APPLICABLE — screen-map entries without code

From `docs/talkaris-screen-map.md` planned sections (v2/v3): `/app/integrations`, `/app/integrations/hubspot`, `/app/settings/brand`, `/app/channels/whatsapp|slack|teams`, `/app/ai/flows`, `/app/ai/models`, `/app/automation/jobs`, `/app/usage`, analytics CSAT/RAG cards, bot-builder "AI Model" section — **no component files exist; not yet implemented.** All v1.5 planned screens (settings members/api-keys/webhooks/notifications, knowledge schedules, bot test, live queue) **do exist** and are covered above.

## 3. Migration checklist (100% of discovered user-facing UI)

### Global / tokens
- [ ] Collapse legacy token block (`styles.css:1164`) into the warm replatform block (`:2650`); single `:root`
- [ ] Replace all `#6366f1` / `#8b5cf6` / `#4f46e5` / `#7c3aed` literals (lines 1624, 1789, 3277-3368, 4773-4930) with tokens
- [ ] Replace `#fff`/`#ffffff` text literals with `--ck-primary-ink` / text tokens
- [ ] Add glass fallbacks: `@supports not (backdrop-filter)`, `prefers-contrast`, `prefers-reduced-transparency`
- [ ] Add `prefers-reduced-motion` block
- [ ] Add optional `[data-theme="dark"]` warm-dusk theme (design.md §3.2)
- [ ] Update `index.html` theme-color `#0f172a` → `#F8F4EF`
- [ ] Resolve font decision (Inter vs Manrope/Outfit); update `index.html` link + `--ck-font-*`
- [ ] Extend `design-governance.test.ts` with indigo/violet literal ban
- [ ] Delete or migrate orphan `superadmin-page` / `tenant-dashboard-page` components

### Marketing (P1)
- [ ] Home `/` + `/en`
- [ ] `/funcionalidades` + `/en/features`
- [ ] `/integraciones` + `/en/integrations`
- [ ] `/casos-de-uso` + `/en/use-cases`
- [ ] `/faq` + `/en/faq`
- [ ] `/precios` + `/en/pricing`
- [ ] `/clientes` + `/en/customers` (incl. `testimonial-strip` accent)
- [ ] `/blog`, `/blog/:slug` (+EN) — protected long-form surfaces
- [ ] `/privacidad`, `/terminos` (+EN)
- [ ] `/solicitar-demo` + `/en/request-demo` form
- [ ] Shared: `marketing-frame`, `logo-bar`, `widget-demo` swatch palette

### Auth (P1)
- [ ] `/login`
- [ ] `/reset-password`

### Cockpit (P2)
- [ ] Shell (sidebar/topbar, mobile nav)
- [ ] Dashboard
- [ ] Bots: list, builder, studio, test, deployments
- [ ] Conversations: list, live queue, detail
- [ ] Knowledge: sources, documents, ingestions, schedules
- [ ] Analytics
- [ ] Channels
- [ ] Leads
- [ ] Developers
- [ ] Settings: workspace, members, api-keys, webhooks, notifications

### Admin (P3)
- [ ] Admin shell
- [ ] Overview, requests, tenants, users, platform

### Widget (P2)
- [ ] `frame.html` warm retokenization (cheap glass)
- [ ] `embed.js` launcher button colors
- [ ] Tenant accent override still functions

## 4. Verification strategy (applies to every item)

1. `cd apps/portal && npm run build` — SSR build passes.
2. `cd apps/portal && npm run test` — design-governance contract passes (no inline styles, ck form primitives, no banned literals).
3. Visual screenshot per screen at 390×844 and 1440×900 (Playwright), light theme canonical; check composited contrast over glass, dot-grid/gradient warmth, and focus rings.
