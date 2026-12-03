# Design Tokens — Warm Ambient Liquid Glass

M01 output. Single source: `apps/portal/src/styles.css` (all styling lives here; enforced by `src/design-governance.test.ts`). Line numbers refer to that file.

## 1. Token architecture

Tokens are defined in three layers:

| Layer | Location | Purpose |
|---|---|---|
| `:root` (base) | 1164–1225 | Cockpit/shell defaults — warm-dusk fallback values; overridden by surface scopes below |
| `:root` (replatform) | 2650–2704 | Fonts, spacing, radii, blur, motion, primary/accent/status, warm shadows |
| Surface scopes | 2758–2808 (`.ck-surface--marketing`), 2810–2859 (`.ck-surface--cockpit`), 2863–2965 (dark) | Per-surface color/surface/border/text + `--page-gradient`, plus legacy alias mapping |

The two `:root` blocks intentionally overlap (e.g. `--ck-radius` appears at 1214 and 2661); the later block wins by cascade order.

## 2. Core token tables

### Typography

| Token | Value | Usage |
|---|---|---|
| `--ck-font-body` | `"Manrope", "Segoe UI", sans-serif` | body copy (`2652`) |
| `--ck-font-heading` | `"Outfit", "Segoe UI", sans-serif` | h1–h6, brand, card/stat titles (`2653`, applied 2718–2738) |

### Color — primary / accent

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--ck-primary` | `#795047` (warm brown) | `#f0c1aa` (peach) | primary actions, gradients |
| `--ck-primary-hover` | `#684239` | `#f6d3c2` | hover state |
| `--ck-primary-ink` | `#ffffff` | `#292325` | text on primary |
| `--ck-primary-soft` | `rgba(121,80,71,.14)` | `rgba(240,193,170,.16)` | tint fills |
| `--ck-primary-glow` | `rgba(121,80,71,.24)` | `rgba(240,193,170,.28)` | glow shadows |
| `--ck-accent` | `#7c5a8d` (muted plum) | `#c9aed6` | AI moments only (design.md: restrained plum) |
| `--ck-accent-strong` | `#6a4c7a` | `#d8c2e2` | accent text |
| `--ck-accent-soft` | `rgba(124,90,141,.16)` | `rgba(201,174,214,.18)` | tint fills |
| `--ck-accent-glow` | `0 0 0 3px rgba(124,90,141,.28)` | `…(201,174,214,.32)` | focus ring on inputs |
| `--ck-focus` | `#795047` | `#f0c1aa` | `:focus-visible` outline color |

### Text

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--ck-text` | `#292325` | `#faf3ee` | primary text |
| `--ck-text-soft` | `#5f5655` | `#ddd0cc` | secondary text |
| `--ck-text-muted` | `#6f4d47` | `#b9a8a2` | muted/labels |
| `--ck-text-inverse` | `#fff9f4` | `#292325` | text on dark fills |

### Surfaces (glass material model)

| Token | Light | Dark | design.md §5 mapping |
|---|---|---|---|
| `--ck-surface-base` | `rgba(255,249,244,.55)` | `rgba(55,45,47,.65)` | **glass** — lowest tier, ambient panels |
| `--ck-surface-panel` | `rgba(255,249,244,.72)` | `rgba(55,45,47,.76)` | **subtle-standard** — cards, toolbars, header |
| `--ck-surface-raised` | `rgba(255,249,244,.84)` | `rgba(55,45,47,.86)` | elevated — inputs, secondary buttons |
| `--ck-surface-overlay` | `rgba(255,249,244,.88)` | `rgba(40,33,35,.92)` | elevated — overlays/menus |
| `--ck-surface-strong` | `rgba(255,249,244,.90)` | `rgba(55,45,47,.92)` | elevated high |
| `--ck-surface-high` | `rgba(255,249,244,.94)` | `rgba(66,55,57,.92)` | elevated highest |
| `--ck-surface-protected` | `#fff9f4` (opaque) | `#332d2f` (opaque) | **solid** — protected/fallback surface |
| `--ck-glass-stroke` | `rgba(255,255,255,.68)` | `rgba(255,244,237,.24)` | glass edge highlight |
| `--ck-surface-dark-strong` / `--soft` | `#332a2b` / `#42393c` | same | dark inset surfaces (preview cards, skip link) |

The four tiers map to design.md §5: glass (base .55) → subtle-standard (panel .72) → elevated (raised .84 – high .94) → solid (protected, opaque).

### Borders

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--ck-border` | `rgba(104,66,57,.10)` | `rgba(255,244,237,.12)` | hairlines |
| `--ck-border-strong` | `rgba(104,66,57,.16)` | `rgba(255,244,237,.18)` | inputs, secondary buttons |
| `--ck-border-focus` | `rgba(121,80,71,.45)` | `rgba(240,193,170,.5)` | focus borders |

### Status (AA-tuned per theme)

| Token | Light | Dark |
|---|---|---|
| `--ck-success` / `-soft` | `#2f7a52` / 12% | `#7bc79b` / 14% |
| `--ck-warning` / `-soft` | `#9c6a14` / 12% | `#e3b25f` / 14% |
| `--ck-danger` / `-soft` | `#b4463c` / 12% | `#e08a7e` / 14% |
| `--ck-info` / `-soft` | `#4a6e8c` / 12% | `#8fb6cc` / 14% |

Legacy aliases `--ck-green/--ck-gold/--ck-red` map to success/warning/danger (2694–2696).

### Shadows (warm diffuse, design.md §4.3)

| Token | Light | Dark |
|---|---|---|
| `--ck-shadow-sm` | `0 8px 24px rgba(78,53,46,.08)` | `0 8px 24px rgba(0,0,0,.20)` |
| `--ck-shadow` | `0 14px 38px rgba(78,53,46,.10), 0 2px 8px …(.04)` | `0 14px 38px rgba(0,0,0,.24)` |
| `--ck-shadow-lg` | `0 20px 52px rgba(78,53,46,.16), 0 3px 10px …(.05)` | `0 20px 52px rgba(0,0,0,.30)` |

### Radius / spacing / blur / motion

| Token | Value |
|---|---|
| `--ck-radius-sm / --ck-radius / --ck-radius-lg / --ck-radius-2xl / --ck-radius-pill` | 12 / 18 / 24 / 32 px / 999 px |
| `--ck-space-xs … --ck-space-2xl` | 0.375 / 0.5 / 0.75 / 1 / 1.5 / 2 rem |
| `--ck-blur / -soft / -strong` | blur(22px) / blur(12px) / blur(32px) |
| `--ck-duration-fast / --ck-duration / --ck-ease-out` | 0.16s / 0.26s / cubic-bezier(0.2,0.8,0.2,1) |
| `--ck-sidebar-w / --ck-panel-right-w / --ck-topbar-h / --ck-gap / --ck-gap-sm` | 220px / 220px / 58px / 20px / 12px |

### Page canvas

`--page-gradient` (per surface, 2779–2782 / 2906–2909): two radial warm light fields (peach top-right, rose bottom-left) over a 150° linear ivory base; dark theme uses low-alpha peach/plum fields over `#211e20 → #332a2b`. Replaces the removed dot-grid overlay (comment 2749–2750).

### Legacy alias mapping

Each surface scope also exposes pre-replatform names (`--bg`, `--surface`, `--ink`, `--muted`, `--brand`, `--gold`, `--shadow-xl`, `--radius-xl`, `--container`, etc., 2783–2807) pointing at the new tokens, so older marketing classes consume the new theme unchanged.

## 3. Theme mechanism

- Light is the default on both `.ck-surface--marketing` and `.ck-surface--cockpit`.
- Dark ("warm dusk", design.md §3.2) activates two ways:
  1. Explicit: `[data-theme="dark"]` on the surface element (2863–2912).
  2. System: `@media (prefers-color-scheme: dark)` guarded by `:not([data-theme="light"])` (2914–2965), so an explicit light choice wins over the OS.
- `[data-theme="dark"]` also sets `color-scheme: dark`; `:root` sets `color-scheme: light` (2651).
- Dark blocks duplicate the full token set (colors, surfaces, shadows, gradient) — there is no partial override.

## 4. Accessibility fallbacks (end of file, 5167–5217)

| Block | Lines | Behavior |
|---|---|---|
| `@supports not (backdrop-filter: blur(1px))` | 5175–5188 | All translucent surface tokens swapped to `--ck-surface-protected` (opaque) |
| `@media (prefers-contrast: more), (forced-colors: active), (prefers-reduced-transparency: reduce)` | 5191–5205 | Same opaque swap, plus `--ck-border: currentColor` |
| Global `:focus-visible` | 36–39 | 3px outline, `color-mix(--ck-primary 38%)`, offset 3px |
| Scoped `:focus-visible` | 5208–5217 | 3px solid `--ck-focus`, offset 2px; `:focus:not(:focus-visible)` removes outline |
| `@media (prefers-reduced-motion: reduce)` | 4952–4966 | Disables chat-msg animation and button/nav/logo-bar transitions |

## 5. Documented deviations from design.md

1. **Fonts remain Manrope/Outfit** (2652–2653). design.md prefers Inter; kept to avoid CLS and font-loading/perf churn. Both are open, neutral sans-serifs and satisfy the "neutral sans" intent.
2. **Widget theme swatch presets** (`ck-widget-swatch__chip--indigo/-violet/-midnight/-aurora` and `widget-mockup.is-*` / `ck-widget-preview--*` launchers, ~3378–3460) keep indigo/violet/slate gradients. These are **product data** — customer-selectable chat-widget themes rendered inside previews — not app chrome, and are intentionally out of scope for the warm palette.
3. Two `:root` blocks coexist (legacy cockpit fallback at 1164 vs replatform at 2650). The legacy block is only a fallback for contexts without a `.ck-surface--*` wrapper; consolidation is M02+ cleanup, not a functional defect.
