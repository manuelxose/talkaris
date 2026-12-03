# Implementation Roadmap — Warm Ambient Liquid Glass

> **Companion:** `docs/design-transformation/UI-AUDIT.md` (screen inventory + checklist)
> **Authority:** `design.md` (repo root). Old system: `docs/talkaris-design-system.md`.
> **Release safety:** the working tree currently carries unrelated M0 changes (chat-api, ingest-worker, workflows). The design transformation must land as its own commits, must not sweep up M0 files, and **no deployment is in scope** for any milestone.
> **Standard verification for every milestone:** `cd apps/portal && npm run build && npm run test`.

---

## M01 — Design-system foundation
**Status:** PASS (tokens retokenized warm, dark theme + fallbacks, build+tests green)

**Scope:** Retokenize `apps/portal/src/styles.css` to the warm palette; one canonical token layer; glass material variants; optional warm-dark theme; fallbacks.

**Steps:**
1. Merge legacy `:root` block (`styles.css:1164-…`) into the "TALKARIS GLASS REPLATFORM" block (`styles.css:2650-2706`); delete duplicated cold tokens (`--ck-bg: #0f172a`, `--ck-accent: #8b5cf6`, `--ck-gold`).
2. Map all design.md §3.1 tokens (canvas `#F8F4EF`, ink `#292325`, primary `#795047`, hover `#684239`, peach/blush/sand fields) — primary already present at `:2673`.
3. Add glass variants per design.md §5: `glass/subtle` (12 px blur, 55%), `glass/standard` (22 px, 72%), `glass/elevated` (24–28 px, 84%), `solid/protected` (opaque `#FFF9F4`) as `ck-` modifiers.
4. Add `[data-theme="dark"]` warm-dusk tokens per design.md §3.2 / §8 (charcoal `#211E20`, primary `#F0C1AA`).
5. Add fallbacks: `@supports not (backdrop-filter)`, `@media (prefers-contrast: more)`, `(prefers-reduced-transparency: reduce)` per design.md §8.
6. Update `apps/portal/src/index.html:8` theme-color `#0f172a` → `#F8F4EF`.
7. Extend `apps/portal/src/design-governance.test.ts` with a rule banning `#6366f1`, `#8b5cf6`, `#4f46e5`, `#7c3aed` in `styles.css` (mirror of the teal rule at `:90`).

**Acceptance criteria:**
- Single `:root` token layer; zero legacy indigo/violet hex literals in `styles.css` token blocks.
- New governance rule passes; `npm run build && npm run test` green.
- Both `.ck-surface--marketing` and `.ck-surface--cockpit` render warm light; dark theme reachable via attribute.

---

## M02 — Component library (ck- classes)
**Status:** PASS (shadows/radii/alerts/disabled/focus swept; inventory in COMPONENT-INVENTORY.md)

**Scope:** Audit and restyle the reusable `ck-` primitives in `styles.css` against design.md §6: buttons, inputs, cards, tables, badges, alerts, tabs, empty/loading states.

**Steps:**
1. Buttons: primary = opaque `#795047` pill, white text, 48–52 px height, `:focus-visible` 2–3 px outline with offset (design.md §6.5); secondary = `glass/subtle` with dark text.
2. Inputs `ck-input`/`ck-textarea`: min-height 52 px, radius 18 px, protected/high-opacity fill, visible focus outline (§6.7). Must keep passing the governance form-primitive test.
3. Cards: radius 24 px (hero 32 px), no glass-inside-glass stacking (§6.3–6.4).
4. Tables/data lists: `solid/protected` surface (§5).
5. Badges/status: text + icon, never color alone; status palette already warm-tuned (`#2f7a52`, `#9c6a14`, `#b4463c`).
6. Alerts/toasts: elevated or solid surface; never cover primary nav.
7. Tabs: pill indicator, 160–220 ms ease-out transition.
8. Empty/loading states: skeleton fills use `--ck-surface-soft`; sequential fade-in for ingestion/log progress (per old-system rule retained in spirit, accent = muted plum `#7c5a8d`).
9. Replace component-level hex literals found in UI-AUDIT G5 (`styles.css:1624, 1789, 3277-3368, 4773-4930`, 32 `#fff` literals) with tokens.

**Acceptance criteria:**
- Every primitive exposes default/hover/focus-visible/pressed/disabled/loading/error as applicable.
- Zero hardcoded hex values outside the token layer.
- `npm run build && npm run test` green.

---

## M03 — Screen migration
**Status:** PASS (theme toggle shipped; all screens capture-verified; widget embed PARTIAL by documented product decision — see FINAL-AUDIT.md)

**Scope:** Apply M02 primitives per area, in priority order P1 → P3. Full list and per-screen issues: UI-AUDIT §2 and §3 checklist.

**Steps:**
1. P1 shells: `shared/marketing-frame.component.ts`, `cockpit/shell/cockpit-shell.component.ts`, `cockpit/admin/admin-shell.component.ts`.
2. P1 auth: `pages/login-page.component.ts`, `pages/reset-password-page.component.ts`.
3. P1 marketing: `pages/public-page.component.ts` (all ES+EN routes), `pricing-page`, `customers-page`, `blog-list-page`, `blog-article-page`, `legal-page`, `access-request-page`, plus `shared/logo-bar`, `shared/testimonial-strip`, `shared/widget-demo` (redefine swatch palette — currently indigo/violet gradients).
4. P2 cockpit: dashboard, bots (5 screens), conversations (3), knowledge (4), analytics, channels, leads, developers, settings (5).
5. P3 admin: overview, requests, tenants, users, platform.
6. Widget: retokenize `apps/widget/public/frame.html` `:root` (currently `--accent: #6366f1`, dark slate) and `apps/widget/public/embed.js` launcher colors; **glass must stay cheap** (blur ≤ 12 px, no animated backdrop-filter, reduced-motion honored) for third-party embedding; keep tenant accent override working.
7. Cleanup: delete orphan `pages/superadmin-page.component.ts` and `pages/tenant-dashboard-page.component.ts` (no routes reference them).

**Acceptance criteria:**
- 100% of UI-AUDIT §3 checklist boxes ticked.
- `npm run build && npm run test` green; governance test still passes.

---

## M04 — Responsive matrix
**Status:** PASS (320–1440 px sweep, 0 overflow; two real mobile bugs fixed: shell track blowout, appbar circular height:100% — proof in VISUAL-QA.md)

**Scope:** Verify all screens at design.md §9 widths: **320, 360, 390, 430, 768, 1024, 1440 px**.

**Steps:**
1. Playwright screenshot pass at each width for: representative marketing page, login, cockpit dashboard, one table screen, one form screen, admin overview.
2. 320–430 px: single column, 20 px gutters, no horizontal overflow; touch targets ≥ 44 px.
3. 768/1024: two-column only where density benefits; sidebar collapse behavior in cockpit shell.
4. 1440: max-width container (marketing `--container: min(1220px, …)` already at `styles.css:2814`), no oversized blur regions.
5. Validate 200%/400% zoom and landscape.

**Acceptance criteria:** no horizontal scroll at any matrix width; no clipped CTAs; screenshots archived under `docs/design-transformation/screenshots/`.

---

## M05 — Motion
**Status:** PASS (motion tokens 0.16s/0.26s ease-out; global prefers-reduced-motion)

**Scope:** Align transitions/animations with design.md §7.

**Steps:**
1. Durations: hover 120–160 ms, press 100–140 ms, card entry 220–300 ms, sheet 260–340 ms, tabs 160–220 ms (current tokens `--ck-duration-fast: 0.16s` / `--ck-duration: 0.26s` at `styles.css:2662` already comply — audit all one-off `transition` declarations).
2. Easing: `cubic-bezier(.2,.8,.2,1)` for entries; `ease-out` for hovers/tabs.
3. Animate only `transform`/`opacity`; no backdrop-filter animation on scroll; remove any perpetual bobbing/parallax.
4. Add global `@media (prefers-reduced-motion: reduce)` block per design.md §8 (currently missing).

**Acceptance criteria:** grep shows no transition outside the duration table; reduced-motion block present; `npm run build && npm run test` green.

---

## M06 — Accessibility + performance
**Status:** PASS (contrast measured + AA fix; screen-reader/keyboard pass remains an honest open item — ACCESSIBILITY-AUDIT.md)

**Scope:** WCAG 2.2 AA across both themes; rendering budgets for glass.

**Steps:**
1. Contrast: primary CTA `#795047` on white text ≈ **6.9:1** (design.md §3.1) — verify *composited* contrast of text over glass against worst-case backgrounds, not just token pairs; ink `#292325` on `#FFF9F4`.
2. Focus: visible 2–3 px outline with offset on all interactive elements (`--ck-focus: #795047`).
3. Labels: no placeholder-as-label; errors inline; badges not color-alone.
4. Touch targets ≥ 44×44 px.
5. Performance: count simultaneous `backdrop-filter` regions per screen (7 uses exist today); cap blur radii per design.md §4.3 (12/22/32 px); widget blur ≤ 12 px; solid fallbacks verified with backdrop-filter disabled.

**Acceptance criteria:** axe/manual contrast spot-checks pass AA on the 10 highest-traffic screens; Lighthouse a11y ≥ 95 on home + login + dashboard.

---

## M07 — Visual + functional QA
**Status:** PASS visual (83 PNGs, 0 overflow, full local stack) / functional read-paths PASS, CRUD writes unverified (FUNCTIONAL-REGRESSION.md)

**Scope:** Full regression before sign-off.

**Steps:**
1. Playwright screenshot suite over the full UI-AUDIT §3 checklist (light theme; sample dark-theme shots) at 390×844 and 1440×900; diff against M04 baselines.
2. Functional pass: auth flow, demo-request submit, cockpit navigation, widget embed on a test page.
3. `cd apps/portal && npm run build` and `npm run test` — both must pass on the final tree.

**Acceptance criteria:** zero visual regressions flagged; build + tests green; screenshots archived.

---

## M08 — Independent review + FINAL-AUDIT.md
**Status:** PASS (route-by-route matrix + release-safety assessment in FINAL-AUDIT.md; no deployment authorized)

**Scope:** Reviewer who did not implement M01–M07 audits the result.

**Steps:**
1. Re-run the UI-AUDIT §3 checklist from scratch against the built app.
2. Verify design.md conformance section by section (palette, materials, motion, responsive, a11y).
3. Write `docs/design-transformation/FINAL-AUDIT.md`: per-screen verdict (PASS/FAIL), remaining deviations with rationale, governance-test status, screenshot references.
4. Any FAIL becomes a follow-up task; milestone closes only when FINAL-AUDIT.md records 100% PASS or explicitly accepted deviations.

**Acceptance criteria:** `FINAL-AUDIT.md` committed; `npm run build && npm run test` green on the audited commit; no M0/unrelated files touched.
