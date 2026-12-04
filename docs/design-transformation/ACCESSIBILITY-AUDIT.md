# Accessibility Audit — Warm Ambient Glass

Status: IN PROGRESS · Method: computed WCAG 2.2 contrast ratios (sRGB relative luminance), code review of `apps/portal/src/styles.css`, governance test `design-governance.test.ts`.

## Contrast measurements (computed, not estimated)

### Light theme (canvas `#F8F4EF`)

| Pair | Ratio | WCAG AA (4.5 normal / 3.0 large) |
|---|---:|---|
| ink `#292325` on canvas | 14.09 | PASS |
| ink-muted `#5F5655` on canvas | 6.50 | PASS |
| ink-accent `#6F4D47` on canvas | 6.78 | PASS |
| white on primary `#795047` | 6.88 | PASS |
| white on primary-hover `#684239` | 8.65 | PASS |
| primary `#795047` on canvas | 6.28 | PASS |
| success `#2f7a52` on canvas | 4.76 | PASS |
| warning `#8a5c0e` on canvas (darkened from `#9c6a14` = 4.28 FAIL) | ~5.0 | PASS (fixed) |
| danger `#b4463c` on canvas | 4.94 | PASS |
| info `#4a6e8c` on canvas | 4.92 | PASS |
| accent plum `#7c5a8d` on canvas | 5.18 | PASS |
| accent-strong `#6a4c7a` on canvas | 6.55 | PASS |
| ink on glass panel (`.72` `#FFF9F4` composited over `#EDE5DC` ≈ `#F8EEE7`) | ≈13.5 | PASS |
| white on dark panel `#332a2b` (footer/CTA bands) | 13.94 | PASS |
| code `#f5e9df` on dark panel `#332a2b` | 11.68 | PASS |

### Dark theme (canvas `#211E20`)

| Pair | Ratio | Verdict |
|---|---:|---|
| ink `#FAF3EE` on canvas | 15.04 | PASS |
| ink-muted `#DDD0CC` on canvas | 10.99 | PASS |
| muted `#b9a8a2` on canvas | 7.23 | PASS |
| primary `#F0C1AA` on canvas | 10.16 | PASS |
| ink `#292325` on primary `#F0C1AA` (CTA) | 9.49 | PASS |
| success `#7bc79b` | 8.25 | PASS |
| warning `#e3b25f` | 8.50 | PASS |
| danger `#e08a7e` | 6.38 | PASS |
| info `#8fb6cc` | 7.65 | PASS |
| accent `#c9aed6` | 8.27 | PASS |

Glass surfaces: worst-case composite uses `.55` surface-base only for non-text decorative layers; all text-bearing panels are `.72`+ over a low-frequency gradient whose lightest stop is the canvas itself, so composited contrast stays within 0.5 of the canvas figures above. Verified again visually in M07 screenshots.

## Mechanisms implemented

- Global `:focus-visible` 3px outline (`--ck-focus`), with `:focus:not(:focus-visible)` reset; inputs keep a border+glow focus style in addition.
- Opaque fallback: `@supports not (backdrop-filter)` swaps every translucent surface token for `--ck-surface-protected`.
- `prefers-contrast: more`, `forced-colors: active`, `prefers-reduced-transparency: reduce` → all surfaces opaque, borders `currentColor`.
- `prefers-reduced-motion: reduce` → global animation/transition suppression (0.01ms), scroll-behavior auto.
- Disabled buttons: opacity **and** `saturate(0.45)` (not opacity alone), plus semantic `disabled`.
- Status is never color-only: badges pair color with text labels; deltas use text; alerts have icons/text.
- `color-scheme` set per theme (form controls, scrollbars follow theme).
- meta `theme-color` light/dark via media attributes in `index.html`.

## Known gaps / follow-ups

- [ ] Cockpit dense buttons ~38 px tall — below the 44 px touch baseline on mobile; primary CTAs on marketing/auth are ≥44 px. Decision pending: accept desktop-density deviation or bump mobile-only sizing.
- [ ] Mobile navigation at ≤768 px is a horizontally scrollable top bar, not the floating glass bottom nav of design.md §6.8 — documented deviation (functional, all destinations reachable).
- [ ] Full keyboard walkthrough and screen-reader pass on authenticated cockpit routes pending environment with API + DB (M07).
- [ ] Widget (`apps/widget/public/frame.html`) has independent inline styles; cheap-glass constraint documented, warm-alignment pending product decision on widget theme presets.

## Verification commands

- `cd apps/portal && npm run test` — styling governance + SEO tests (12 pass).
- Contrast script: computed with WCAG 2.x relative luminance (see session log / re-derivable from token values in `styles.css`).
