# Component Inventory — Warm Ambient Liquid Glass

Inventory of shared component classes in `apps/portal/src/styles.css` (5217 lines, single styling source; governance test forbids inline/component styles). Status is measured against the design.md component contract: full state coverage = hover / focus-visible / disabled / loading / empty where applicable.

Legend: **OK** = meets contract, **GAP** = missing states or contract items, **M02/M03** = milestone that should address it.

## Cockpit shell & navigation

| Component | Lines | Variants | States covered | Status |
|---|---|---|---|---|
| `.ck-shell` (grid layout) | 1320–1470 | 3-col shell (sidebar / main / right panel) | responsive collapse at 1280/1024 | OK |
| `.ck-sidebar`, `.ck-nav`, `.ck-nav__item` | 1604–1767 | nav items with icon, `::before` active bar | hover (1713), `.is-active` (1718) | GAP — no focus/disabled treatment beyond global outline → M02 |
| `.ck-brand` (sidebar brand) | 1604–1640 | — | — | OK |
| Workspace selector | 1640–1670 | — | — | GAP — verify keyboard interaction → M02 |
| Sidebar footer, `.ck-user-pill__btn` | 1767–1833 | — | hover (1829) | OK |
| `.ck-appbar` (topbar) | 1833–1862 | brand override inside appbar (1470–1480) | — | OK |
| `.ck-topnav`, `.ck-topnav__item` | 1480–1534 | icon support | hover (1515), `.is-active` (1520/1530) | OK |
| `.ck-panel-right`, `.ck-panel-quick__item` | 1534–1604 | quick actions | hover (1599) | OK |
| `.ck-content` | 1862–1912 | — | — | OK |

## Cockpit primitives

| Component | Lines | Variants | States covered | Status |
|---|---|---|---|---|
| `.ck-card` | 1912–1956 | `__title`, interactive `.ck-card-link` (hover 3639), `.ck-nav-card` (hover 3650), `.ck-history-card` (hover/is-active 3776) | hover on link variants | OK |
| `.ck-stat` | 1956–2005, 4153 | stats grid + value/delta | — | OK |
| `.ck-table` | 2005–2067 | header, cells | row hover (2052) | GAP — no mobile/stacked strategy, no empty-row styling → M03/M04 |
| `.ck-badge` | 2067–2121 | `--default/--success/--warning/--danger/--info/--accent` (2082–2113) | — | OK |
| `.ck-btn` | 2121–2200 | `--primary/--secondary/--ghost/--danger`, `--sm`, `--icon` | hover all variants; `:disabled` = **opacity 0.5 + not-allowed only** (2143) | GAP — disabled is opacity-only (flag per design.md); no loading/spinner state → M02 |
| `.ck-field`, `.ck-label`, `.ck-input/.ck-select/.ck-textarea` | 2202–2285 | `--readonly` (2245), select sizing variants `--compact/--wide/--project` (3627–3628 area), `.ck-form-grid(-three)`, `.ck-form-stack` | `:focus` = accent border + `--ck-accent-glow` (2232–2238) | GAP — focus uses `:focus` not `:focus-visible`; no disabled/invalid styling → M02 |
| `.ck-checkbox`, `.ck-check-row` | 2266–2284 | — | `accent-color: var(--ck-primary)` | GAP — relies on native control; no focus ring → M02 |
| `.ck-toolbar`, `.ck-search(-wrap/-icon)` | 2286–2319 | search with icon | — | GAP — `.ck-search` uses `padding-left … !important` (2318); refactor → M02 |
| `.ck-empty` | 2321–2349 | `__icon/__title/__sub` | empty state itself | OK — used across cockpit lists |
| `.ck-skeleton` | 2351–2363 | shimmer keyframes | loading state | GAP — class exists but adoption is partial (skeleton/spinner usage concentrated in ~20 cockpit components; marketing/auth have none) → M02 |
| `.ck-alert` | 2365–2387 | `--success/--danger` | — | GAP — **no `--warning`/`--info` variants** despite status tokens; borders hardcode old green/red rgba(16,185,129)/(239,68,68) instead of tokens (2380/2386) → M02 |
| `.ck-code` | 2389–2400 | — | — | OK |
| `.ck-tabs`, `.ck-tab` | 2402–2432 | — | `.is-active` gradient pill (2428); no hover | GAP — no hover/focus state → M02 |
| Grids `.ck-grid-two/-three/-sidebar` | 2434–2459 | — | responsive 768px | OK |
| Divider, card section heading | 2459–2478 | — | — | OK |

## Marketing & auth

| Component | Lines | Variants | States covered | Status |
|---|---|---|---|---|
| `.site-header`, `.site-nav`, `.brand-lockup`, `.menu-toggle` | 57–161 | `site-nav__link--lang` | hover / `.is-active` (153–157); mobile toggle at 860px | OK |
| `.button`, `.button-primary` | 2981–2997 + base 337 | `button-primary--header` | hover (337, 2999) | GAP — no disabled/loading state → M02 |
| Hero (`.hero-surface`, `.hero-copy-pane`, `.hero-visual`) | 163–242 + | `--home`, compact hero | — | OK |
| `.feature-card`, `.blog-card` | 574–575 hover | grid cards | hover lift | OK |
| `.timeline-card` | 621–649 | timeline grid | — | OK |
| `.cta-panel` | 665 | — | responsive stack 860px | OK |
| `.site-footer` | 681–691 | link grid | responsive | OK |
| `.form-pitch-card` | 231, 870 | compact hero variant | — | OK |
| `.login-shell`, `.login-card`, `.login-aside` | 4344–4529 | split layout | aside hidden ≤960px | OK |
| `.pricing-card`, `.pricing-table` | 4543–4629 | row hover (4625) | hover | OK |
| Blog (`.blog-search__input`, `.blog-category-btn`, `.blog-card--featured`, article cards) | 4258–4343 | featured card | input focus (4269), btn hover (4288), link hover (4324) | OK |
| `.testimonial-strip` | 4889–4940 | — | — | OK |
| `.logo-bar` | 4795–4824 | marquee track | hover pause/dim (4819); reduced-motion stops track (4960) | OK |
| `.marketing-frame` (shared frame) | 4824–4889 | sticky-cta with close hover (4857) | hover | OK |
| `.inline-demo-*` (widget demo) | 4773–4794 | demo panel + form | stacks ≤720px | OK |
| `.chat-msg` (marketing chat mock) | ~4141 + reduced-motion 4953 | entrance animation | reduced-motion disables | OK |

## Bot studio & widget preview

| Component | Lines | Variants | States covered | Status |
|---|---|---|---|---|
| `.wizard-container/-sidebar/-content` | ~4050–4164 | step wizard | stacks ≤1024px | OK |
| `.tone-card`, `.ck-widget-swatch` | ~3320–3377 | swatch grid + `__chip/__badge/__label` | hover, `.is-active` (3341–3357) | OK — swatch gradient presets (indigo/violet/midnight/aurora, 3378–3381) are **product data**, not chrome |
| `.preview-card`, `.ck-widget-preview` | 3388–3419 | dark preview shell | — | OK |
| `.chat-bubble` | 3421–3433 | `.bot` (primary→accent gradient) | — | GAP — user bubble variant absent; hardcoded `color: white` (3431) → M03 |
| `.widget-mockup`, `.ck-widget-preview__launcher` | 3435–3460 | `is-indigo/is-violet/...` theme variants | — | OK (product data) |
| `.bot-studio-layout`, `.conversation-sidebar`, runtime live frame | ~4100–4250 | launcher/iframe modes | responsive 1024/768 | OK |
| `.ck-breadcrumb-link` | 4160 | — | hover | OK |

## Cross-cutting gaps for M02/M03

1. **Disabled = opacity-only everywhere** (`.ck-btn:disabled` 2143 is the only disabled rule in the file; `.button` has none). Design contract requires a distinct disabled visual, not just transparency.
2. **No loading state on buttons**; `.ck-skeleton` exists but is not wired into card/table/list placeholders consistently.
3. **`.ck-alert` hardcodes legacy rgba borders** and lacks warning/info variants.
4. **Form focus uses `:focus`** (suppressible by mouse) instead of the token-driven `:focus-visible` system; checkboxes have no custom focus.
5. **`.ck-search` `!important`** (2318) — governance-friendly refactor needed.
6. **Tables have no <768px strategy** — horizontal scroll vs stacked cards undecided (M03, validated in M04).
7. **`ck-auto-*` utility classes** (~4968–5165) — extracted inline-style utilities; functional but unsemantic; audit and fold into real classes in M03.
