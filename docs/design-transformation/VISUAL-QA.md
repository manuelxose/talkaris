# VISUAL-QA — Warm Ambient Liquid Glass transformation

Evidence captured with Playwright (Chromium) against the full local stack
(postgres + API :4101 + portal :4103 + widget :4102). Scripts and PNGs:
`tmp-storage/visual-qa/` (`capture.cjs` public pages, `capture-app.cjs`
authenticated cockpit/admin pages, cookie from `POST /v1/auth/login`).

## Coverage

- Public/marketing surface (`capture.cjs`): 50 PNGs — home, product, pricing,
  docs, blog, legal, login — at 390/768/1440 px, light + dark.
- Authenticated surface (`capture-app.cjs`): 33 PNGs — cockpit dashboard, bots,
  bot new, conversations, leads, knowledge (+documents/ingestions/schedules),
  channels, deployments, analytics, developers, settings (+api-keys), admin
  overview/platform/requests/tenants/users — at 1440 px, plus key screens at
  390 px light + dark.

## Checks performed

- Horizontal overflow scan on every capture: **0 pages with overflow**.
- Console errors: only benign Google Identity client-id warnings (pre-existing).
- Manual review of rendered PNGs: spacing, typography, glass hierarchy,
  warm palette application, dark theme, mobile navigation.

## Findings and fixes (all verified via computed styles + re-capture)

1. **`.ck-shell` track blowout at ≤1024 px** — `grid-template-columns: 1fr`
   resolved to max-content (~723 px) inside Angular's inline route hosts.
   Fix: `minmax(0, 1fr)` + `app-root, app-cockpit-shell, app-admin-shell { display:block }`.
   Verified: track = 370 px at 390 viewport.
2. **Wrapped appbar painted over page content at ≤768 px** — `.ck-appbar .ck-brand`
   and `.ck-topnav` used `height: 100%` inside an auto-height wrapped flex bar
   (circular percentage sizing): children painted up to y=383 while the bar
   itself was 155 px, overlapping the H1. Fix: `height: auto` (+ brand
   `min-height: var(--ck-topbar-h)`) in the 768 px media block, shell rows
   `auto minmax(0,1fr)`. Verified: all appbar children inside 0–175 px,
   H1 below at y=191. Evidence: `probe2-390.png` (before) vs `fixed-390.png` (after).
3. **Tofu glyph `◫`** rendered as missing-glyph boxes in five components
   (knowledge-sources, channels, dashboard, settings, cockpit-shell ×2).
   Replaced with `≡`. Verified in re-captures.

## Known limitations

- Widget embed (`widget/frame.html`) keeps its own indigo launcher presets by
  design — these are per-tenant product theme presets, host-page performance
  constraints apply (no heavy backdrop-filter on third-party pages).
- Screen-reader passes and reduced-motion visual verification were done via
  CSS/ARIA inspection, not assistive-technology runs.
