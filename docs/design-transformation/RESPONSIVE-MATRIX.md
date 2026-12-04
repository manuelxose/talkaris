# Responsive Matrix — Warm Ambient Liquid Glass

All breakpoints live in `apps/portal/src/styles.css`. Design.md §9 requires validation at **320 / 360 / 390 / 430 / 768 / 1024 / 1440** (reference artboard 390×844; also 360×800, 430×932). All queries are `max-width` (desktop-down), except feature/preference queries.

## 1. Breakpoint inventory

| Line | Query | What changes |
|---|---|---|
| 1079 | `max-width: 1120px` | Marketing: hero/section/article/footer/split/dashboard layouts → 1 column; stat/content/timeline/faq/blog grids → 2 columns; article sidebar un-sticks |
| 1114 | `max-width: 860px` | Marketing header: hamburger `.menu-toggle` appears, `.site-nav` collapses to vertical `.is-open` menu; cta-panel/dashboard-header stack; footer links → 2 cols |
| 2481 | `max-width: 1280px` | Cockpit: right context panel `.ck-panel-right` hidden; shell → sidebar + main |
| 2492 | `max-width: 1024px` | Cockpit: `.ck-sidebar` hidden; shell → topbar + main; appbar padding reduced. **No replacement navigation is shown** |
| 2516 | `max-width: 768px` | Cockpit: grids → 1 col, stats → 2 cols, content padding 16px, appbar wraps with `.ck-topnav` moving to full-width row 3 |
| 2561 | `max-width: 640px` | Marketing: container → `100vw - 22px`; cards → 20px padding / 24px radius; hero h1 clamps to vw; all grids → 1 col; buttons full-width; brand tagline hidden; images 4:3 |
| 2914 | `prefers-color-scheme: dark` | Theme, not layout (see DESIGN-TOKENS.md §3) |
| 4164 | `max-width: 1024px` | Bot studio: wizard → vertical, sidebar becomes top strip; bot-studio layout/conversation sidebar/tone+swatch grids/color fields → 1 col; live preview frame 62vh |
| 4212 | `max-width: 768px` | Bot studio/forms: row/flex helpers stack; select & max-width utilities go full-width; shell uses `100dvh`; preview frame 58dvh; launcher compact |
| 4335 | `max-width: 768px` | Blog: featured card → 1 column, body padding 1.5rem |
| 4530 | `max-width: 960px` | Auth: `.login-aside` hidden, login panel single column centered |
| 4783 | `max-width: 720px` | Widget demo: `.inline-demo-panel` → 1 column |
| 4952 | `prefers-reduced-motion: reduce` | Disables chat-msg animation, button/nav/logo-bar transitions |
| 5191 | `prefers-contrast: more, forced-colors, prefers-reduced-transparency` | Opaque surface fallback (see DESIGN-TOKENS.md §4) |

Effective layout breakpoints: **1280 / 1120 / 1024 / 960 / 860 / 768 / 720 / 640**.

## 2. Coverage vs required validation widths

| Width | Nearest active breakpoints | Expected state |
|---|---|---|
| 320 | 640, 720, 768, 860, 960, 1024, 1120, 1280 all active | Everything single-column; full-width buttons; 20px card padding |
| 360 | same as 320 | same |
| 390 | same as 320 (reference artboard) | same |
| 430 | same as 320 | same |
| 768 | ≤768 cockpit/blog queries just trigger at exactly 768 (`max-width` inclusive) | cockpit appbar wrapped; blog featured stacked |
| 1024 | cockpit sidebar collapse + bot-studio stack trigger at exactly 1024 | cockpit topbar-only; wizard vertical |
| 1440 | none active (all are max-width ≤1280) | full 3-column cockpit shell, full marketing grids |

## 3. Surface × width matrix

Coverage = a media query governs that surface at that width. "GAP" = no layout rule; relies on fluid layout only.

| Surface | 320–430 | 768 | 1024 | 1440 |
|---|---|---|---|---|
| Marketing (hero, grids, footer, header) | covered (640/860/1120) | covered | covered | covered |
| Auth (login) | covered (960 hides aside) | covered | aside hides at ≤960 | covered |
| Cockpit shell (sidebar/topbar/right panel) | covered (768/1024/1280) | covered | sidebar gone — **GAP: no mobile nav** | covered |
| Admin (tables, stats) | stats 2-col at 768; **tables GAP at ≤768 (no scroll/stack rule)** | partial | covered | covered |
| Tables (`.ck-table`) | **GAP — no strategy at any width** | GAP | GAP | covered (desktop) |
| Bot studio (wizard, swatches, preview) | covered (768/1024) | covered | covered | covered |
| Blog | covered (768 + 640/1120) | covered | covered | covered |

## 4. Gaps to verify / fix in M04

1. **320px was never targeted directly** — the smallest breakpoint is 640px. Verify no horizontal overflow at 320 (especially `.ck-search-wrap` min-width 200px inside flex toolbar, cockpit appbar at 2516, tables, `.ck-tabs` `width: fit-content`).
2. **Cockpit navigation <1024px**: sidebar and right panel are `display: none` with no drawer/bottom-nav replacement (design.md §9 expects bottom nav with short labels on mobile). Functional gap, not just visual.
3. **Tables have no small-width strategy** anywhere — choose horizontal scroll wrapper vs stacked cards, then validate 320/360/390/430.
4. **Boundary widths 768 and 1024 are inclusive** (`max-width`) — validate *at* the exact widths, not only between them, since two states flip there simultaneously (cockpit appbar + bot-studio rows at 768; sidebar + wizard at 1024).
5. **720px and 960px singletons** (widget demo, login) sit between the standard tiers — check 720–768 and 860–960 bands for awkward intermediate states.
6. **1440+**: no max-width container check for cockpit (marketing has `--container` 1220px); verify ultrawide cockpit density at 1440 and above.
7. **`100dvh`** is used at 4212–4240 for mobile shell/preview — verify iOS Safari toolbar behavior at 390/430 real devices.
