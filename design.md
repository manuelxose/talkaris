# DESIGN.md — Warm Ambient Glass

> **Status:** Design system specification · v1.0  
> **Target:** Mobile-first application UI, scalable to tablet and desktop  
> **Visual direction:** Warm glassmorphism / spatial-inspired translucency  
> **Reference:** [Unofficial UI on Apple Vision Pro — Liquid Glass Design](https://liquidglassdesign.com/gallery/4unofficial-ui-on-apple-vision-pro-shows-how)  
> **Reference article:** [What if Instagram Went Spatial? — Yanko Design](https://www.yankodesign.com/2023/09/01/what-if-instagram-went-spatial-unofficial-ui-on-apple-vision-pro-shows-how/amp/)

## 0. Purpose and scope

This file is the **source of truth** for the visual language, interaction patterns, design tokens, component styling, and acceptance criteria of the application. It is intended for designers, frontend engineers, and coding agents.

The reference is a *third-party, unofficial spatial UI concept*, **not an official Apple UI kit**. Its characteristic translucent panels and floating composition inspire this system; the application must have its own original layouts, branding, icons, and content. The supplied prompt specifies a **warm, inviting mobile interpretation**, which takes precedence over the neutral tones in parts of the original concept.

**Important distinction:** CSS `backdrop-filter: blur()` creates *frosted-glass glassmorphism*; it does **not** produce physically accurate Liquid Glass refraction or lensing. Do not claim that the CSS-only implementation has optical refraction. Native platform materials or a carefully scoped shader may add advanced lensing later, but they are optional, not a requirement.

**Success criterion:** A user should perceive a calm, premium, tactile interface with obvious hierarchy and effortless readability, not a blur-heavy decorative concept.

---

## 1. Design DNA

| Dimension | Direction | Avoid |
|---|---|---|
| Atmosphere | Warm daylight, soft ambient illumination, serene and welcoming | Neon, cold cyberpunk, aggressive gradients |
| Material | Frosted, translucent, lightly tinted glass with crisp luminous edges | Fully transparent panels with unreadable text |
| Depth | 3–4 clear depth planes; gentle occlusion and subtle elevation | Many overlapping cards and arbitrary z-index |
| Shapes | Soft continuous curves; rounded cards and pill controls | Sharp corners, inconsistent radii |
| Color | Ivory, sand, peach, blush, muted terracotta; restrained plum accent | High-saturation rainbow palettes |
| Composition | Spacious, editorial, one principal point of focus | Clutter, floating decoration competing with actions |
| Typography | Precise, neutral sans serif, strong dark text, comfortable leading | Hairline type, low-contrast labels, text gradients |
| Motion | Slow-feeling but responsive; subtle light and elevation changes | Constant floating, bouncing, parallax overload |
| Surface quality | Smooth gradients, diffuse shadows, delicate highlights | Hard drop shadows, grainy/pixelated textures |

### Non-negotiable principles

1. **Clarity before transparency.** Increase panel opacity or add a contrast scrim whenever foreground readability is at risk.
2. **Glass is a material, not the layout.** Layout, semantics, and state must remain understandable without blur.
3. **Depth expresses hierarchy.** Only actionable or important layers should float above the main content.
4. **Warmth comes from light and restraint.** Never flood the interface with saturated orange or pink.
5. **One hero, few accents.** Use one dominant visual element per screen and one primary action.
6. **Touch-first by default.** All controls must work by touch, keyboard, and assistive technology.
7. **Decorative effects are progressive enhancement.** A solid fallback is a first-class design state.

---

## 2. Art direction and composition

### 2.1 Reference frame

- **9:16** is the preferred aspect ratio for **concept renders and presentation mockups**; it is *not* a fixed viewport constraint for the running product.
- Reference artboard: **390 × 844 logical pixels**, with additional review at **360 × 800** and **430 × 932**.
- Keep essential actions visible within device safe areas. Content should scroll naturally instead of being compressed to fit the artboard.
- Base spacing: **8 px rhythm**, with **4 px** for fine adjustments.
- Typical screen horizontal padding: **20 px** on compact phones, **24 px** on larger phones.
- Place a visually calm, often matte background behind the glass. A blurred photograph may be used only if it is relevant to the product and its brightness is controlled.

### 2.2 Depth planes

| Plane | Content | Treatment | Relative stacking |
|---|---|---|---|
| P0 | Canvas | Ivory/peach gradient + static, diffused light fields | 0 |
| P1 | Primary content | Normal opaque typography, imagery, simple neutral blocks | 10 |
| P2 | Cards / floating controls | Frosted panels, fine border, shadow | 20 |
| P3 | Floating bottom navigation / sticky CTA | Slightly denser glass, elevated shadow | 30 |
| P4 | Modal / bottom sheet / popover | Highest-opacity glass or solid accessible surface + scrim | 40–50 |

Avoid stacking more than **two translucent panels directly over one another**. Do not apply the same blur strength to every layer.

### 2.3 Composition recipe

1. Begin with a **low-frequency background** (no more than two large ambient light blobs).
2. Establish one readable header and one principal content area.
3. Use a single featured/hero card if it supports the screen goal.
4. Use smaller glass cards for secondary information, not for every sentence.
5. Keep navigation calm and visually separate from content.
6. Leave **at least 16–24 px of breathing room** between major visual groups.

Suggested visual balance: approximately **70% calm neutrals, 20% translucent surfaces, 10% restrained color accents**. This is a composition heuristic, not a pixel-count requirement.

---

## 3. Color system

### 3.1 Light theme (default)

| Token | Hex | Usage |
|---|---|---|
| `canvas` | `#F8F4EF` | Base warm ivory |
| `canvas-deep` | `#EDE5DC` | Gradient stop / lower background |
| `surface-solid` | `#FFF9F4` | Readability-first panels / fallback |
| `surface-subtle` | `#F4EBE4` | Dividers, skeleton fills, secondary fields |
| `ink` | `#292325` | Body text, primary headings |
| `ink-muted` | `#5F5655` | Secondary text on light solid surfaces |
| `ink-accent` | `#6F4D47` | Emphasized captions / link text |
| `primary` | `#795047` | Primary buttons and active indicators |
| `primary-hover` | `#684239` | Stronger interaction state |
| `primary-soft` | `#EAD4C9` | Selection tint, not a text color |
| `peach` | `#F1CBB9` | Ambient light field |
| `blush` | `#E9C9CF` | Secondary gradient hue |
| `sand` | `#DCCAB7` | Neutral warm glow |
| `lavender-muted` | `#D9D0E4` | Rare tertiary accent |
| `stroke` | `rgba(255,255,255,.68)` | Inner glass edge |
| `stroke-quiet` | `rgba(104,66,57,.12)` | Fine borders on solid panels |

The primary CTA (`#795047` with white text) offers approximately **6.9:1 contrast**, while dark primary copy on the warm solid canvas is substantially higher. **These numbers do not prove contrast on translucent surfaces:** validate the *composited* colors over the actual worst-case backgrounds.

### 3.2 Optional dark / evening theme

A dark theme should feel like **warm dusk**, never black neon glass. Use it only when the product requires a dark mode; **light mode remains the canonical reference**.

| Token | Hex | Usage |
|---|---|---|
| `canvas` | `#211E20` | Deep warm charcoal |
| `canvas-deep` | `#332A2B` | Ambient gradient stop |
| `surface-solid` | `#332D2F` | Solid card fallback |
| `ink` | `#FAF3EE` | Primary copy |
| `ink-muted` | `#DDD0CC` | Secondary copy |
| `primary` | `#F0C1AA` | Primary accent (dark text on button) |
| `surface-glass` | `rgba(55,45,47,.76)` | Frosted dark panel |
| `stroke` | `rgba(255,244,237,.24)` | Glass highlight border |

Never reuse light-mode white translucent surfaces or white CTA text blindly in dark mode. Test each pairing.

### 3.3 Gradient rules

- Background: radial or broad linear blends with **very low-frequency transitions**.
- Allowed gradient sequence: **ivory → sand → blush/peach**, with muted lavender only when helpful.
- Use **one** major gradient on each screen; blend additional glows very softly.
- Never apply bright gradients to long-form text or critical interactive labels.
- Avoid color noise, sharp bands, and photographic texture underneath dense text.

---

## 4. Tokens: spacing, type, radius, elevation

### 4.1 Spacing and layout

| Token | px | Typical use |
|---|---:|---|
| `space-1` | 4 | Icon/text micro-gap |
| `space-2` | 8 | Tight inline gap |
| `space-3` | 12 | Buttons / compact content |
| `space-4` | 16 | Card content separation |
| `space-5` | 20 | Mobile screen gutters |
| `space-6` | 24 | Major component padding |
| `space-8` | 32 | Section separation |
| `space-10` | 40 | Hero separation |
| `space-12` | 48 | High-level breathing room |

- Minimum touch target: **44 × 44 CSS px**; aim for **48 px** for primary mobile actions.
- Mobile content max width: **560 px** for a focused single-column flow.
- On tablets, use two columns only if content density benefits; do not stretch cards indefinitely.
- Desktop content max width: **1200 px**, with a deliberate grid rather than a giant mobile UI.

### 4.2 Typography

- Preferred: **Inter**, **SF Pro / system UI** where appropriately available, or a compatible system sans. No redistribution of proprietary fonts.
- Text weights: **400** body, **500** labels, **600** buttons/subheads, **700** hero.
- Avoid weight 100–300 on translucent surfaces.

| Role | Size / line-height | Weight | Notes |
|---|---|---:|---|
| Display | 36 / 42 px | 700 | Short one-line hero when possible |
| H1 | 30 / 36 px | 700 | Main screen heading |
| H2 | 24 / 30 px | 650–700 | Section heading |
| H3 | 20 / 26 px | 600 | Card heading |
| Body | 16 / 24 px | 400 | Default readable copy |
| Body small | 14 / 21 px | 400–500 | Supplementary content |
| Label | 14 / 18 px | 600 | Controls |
| Caption | 12 / 18 px | 500 | Only noncritical metadata |

Honor user text scaling and dynamic type. No truncation of form labels, error text, or essential content.

### 4.3 Corners and materials

| Token | Value | Use |
|---|---|---|
| `radius-sm` | 12 px | Inputs, tags |
| `radius-md` | 18 px | Secondary cards |
| `radius-lg` | 24 px | Standard glass cards |
| `radius-xl` | 32 px | Hero panels, sheets |
| `radius-pill` | 999 px | Tab bar, pills, buttons |
| `blur-soft` | 12 px | Compact controls |
| `blur-medium` | 22 px | Standard glass cards |
| `blur-strong` | 32 px | Hero material (rare) |

Depth is conveyed by **soft ambient shadow + inner specular edge + subdued background**. Avoid heavy directional shadows. The brighter top edge should feel like an optical highlight, not a thick white stroke.

---

## 5. Glass material specifications

### `glass/subtle`

- Use: small badges, quiet separators, compact accessory controls.
- Backdrop blur: **12 px**.
- Fill: `rgba(255, 249, 244, 0.55)`.
- Border: **1 px** bright/translucent.
- Shadow: barely visible.

### `glass/standard`

- Use: primary content cards and containers.
- Backdrop blur: **22 px**.
- Fill: `rgba(255, 249, 244, 0.72)`.
- Border: **1 px** translucent ivory.
- Inner sheen: top-weighted white highlight, low opacity.
- Shadow: diffuse and low-opacity.

### `glass/elevated`

- Use: floating nav, important overlay, compact modal shell.
- Backdrop blur: **24–28 px**.
- Fill: `rgba(255, 249, 244, 0.84)`.
- Border: more defined than standard.
- Shadow: larger radius, still gentle.

### `solid/protected`

- Use: long text, form validation, data tables, sensitive/critical flows, contrast fallback.
- Fill: **opaque** `#FFF9F4` (or corresponding opaque dark surface).
- No backdrop blur required.
- Readability beats stylistic consistency here.

**Adaptive material rule:** When placed over high-frequency photos, a translucent card must switch to a higher-opacity or solid variant, or include an inner opaque text layer. A gradient alone is not proof of contrast.

---

## 6. Component library

Each component must expose **default, hover (where relevant), focus-visible, pressed, disabled, loading, error, success** states as appropriate. Components must function independently of backdrop blur.

### 6.1 App shell

- Full-bleed warm gradient background with subtle, static ambient highlights.
- All content bounded by safe areas, including home indicator, notches, and virtual keyboards.
- Header sits over the canvas; use a glass header only while scrolling or when content must pass behind it.
- Horizontal padding: 20 px mobile; allow a comfortable max width.
- Do not lock the document to a 9:16 crop.

### 6.2 Top bar

- Height: **56–64 px** excluding safe area.
- Left: back control or contextual title. Right: at most 1–2 high-priority actions.
- Glass icon controls: **44–48 px** circular/pill hit areas, consistent spacing.
- Never place decorative gloss directly across icon strokes.

### 6.3 Hero card

- Radius: **32 px**. Padding: **24 px** (20 px on 320-wide devices).
- Material: `glass/standard` or `glass/elevated` depending on background.
- Include one dominant title, short supporting text, one primary CTA.
- May include imagery or a low-opacity illustration; if so, provide an opaque/scrim text zone.
- No more than **two secondary visual accents**.

### 6.4 Standard glass card

- Radius: **24 px**; padding: **20 px**; gap: **12–16 px**.
- Title and body use real foreground text colors, not transparent text.
- Entire card clickable only if it represents one destination; use a semantic link/button and visible focus.
- Avoid stacking glass cards inside glass cards; use simple separators or opaque internal blocks.

### 6.5 Primary button

- Height: **48–52 px**; horizontal padding: **20–24 px**.
- Fill: opaque warm brown `primary`; white text; pill radius.
- Focus: **2–3 px** visible outline with offset (not shadow alone).
- Pressed: 1–2% scale is optional; prioritize immediate feedback.
- Disabled: less saturated fill **and** semantic `disabled`, never opacity alone.

### 6.6 Secondary / glass button

- Height: **44–48 px**, `glass/subtle` fill, strong dark text/icon.
- Use a darker outline or solid fill when placed on an extremely light background.
- Label and icon must remain discernible without hover.

### 6.7 Text input / search

- Height: **52 px** minimum; radius: **18 px**.
- Prefer `solid/protected` or high-opacity glass; avoid moving imagery directly behind input text.
- Visible label (placeholder is not a label), optional hint, inline error message.
- Focus-visible outline remains present even if borders or blur are disabled.
- Password, autofill, selection, and mobile keyboard interactions must work normally.

### 6.8 Bottom navigation

- On mobile, present **3–5 destinations** with text labels and recognizable icons.
- Floating pill may use `glass/elevated`; keep it above the safe-area inset.
- Visual height: **64–72 px**, excluding any extra bottom safe-area clearance.
- Active state: warm solid or tinted highlight **plus** a clear label/icon state.
- Do not obscure scrolled content; add scroll padding to compensate for the nav.
- On desktop/tablet, allow a side rail or conventional nav if more appropriate.

### 6.9 Bottom sheet / modal

- Radius: **32 px top corners**; `glass/elevated` only if content stays legible.
- Background scrim for focus separation; modal body can be solid-protected.
- Trap focus when modal, restore focus on close, support Escape where expected.
- Large sheets and long forms should favor opaque inner content over blur.

### 6.10 Chips, badges, switches, toast

- Chips: radius pill, 36–40 px height, modest blur if any.
- Status badges: explicit text + icon/shape; never color alone.
- Switches: use platform semantics and keyboard support; accent with primary palette.
- Toast: elevated/solid surface, short copy, dismissible if persistent; don't cover primary nav.

### 6.11 Content imagery

- Warm neutral photography or tasteful illustration, never gratuitous stock imagery.
- Rounded clipping at card radius; keep faces/product subjects unobscured.
- If glass overlays images, insert a contrast-protection gradient or solid text plate.
- Optimize formats and provide responsive sizing to avoid pixelation.

---

## 7. Motion and interaction

| Interaction | Duration | Easing | Behavior |
|---|---:|---|---|
| Hover highlight | 120–160 ms | `ease-out` | Light/tint adjustment, no dramatic lift |
| Button press | 100–140 ms | `ease-out` | Immediate tactile feedback |
| Card entry | 220–300 ms | `cubic-bezier(.2,.8,.2,1)` | Opacity + small translate (≤ 8 px) |
| Sheet open/close | 260–340 ms | `cubic-bezier(.2,.8,.2,1)` | Translate and fade scrim |
| Tab selection | 160–220 ms | `ease-out` | Subtle selection indicator transition |

- Limit blur/filter animation; prefer `transform` and `opacity`.
- No perpetual bobbing, forced parallax, or cursor-following glow by default.
- Do not animate large backdrop-filter regions on scroll.
- Respect `prefers-reduced-motion: reduce`: remove transforms and nonessential animation.
- No significant content shift when loading or when sticky glass controls appear.

---

## 8. Implementation tokens and CSS baseline

The CSS below is a **portable, framework-agnostic starting point**. Place it in the project's design-token layer and map the components of the chosen framework to these semantic classes. It is not tied to React, Angular, Vue, or a particular UI library.

```css
:root {
  color-scheme: light;
  --wg-canvas: #F8F4EF;
  --wg-canvas-deep: #EDE5DC;
  --wg-surface: #FFF9F4;
  --wg-surface-soft: #F4EBE4;
  --wg-text: #292325;
  --wg-text-muted: #5F5655;
  --wg-primary: #795047;
  --wg-primary-hover: #684239;
  --wg-primary-ink: #FFFFFF;
  --wg-peach: #F1CBB9;
  --wg-blush: #E9C9CF;
  --wg-lavender: #D9D0E4;

  --wg-glass-subtle: rgba(255, 249, 244, .55);
  --wg-glass: rgba(255, 249, 244, .72);
  --wg-glass-elevated: rgba(255, 249, 244, .84);
  --wg-glass-stroke: rgba(255, 255, 255, .68);
  --wg-stroke: rgba(104, 66, 57, .12);
  --wg-focus: #795047;

  --wg-space-1: 4px;
  --wg-space-2: 8px;
  --wg-space-3: 12px;
  --wg-space-4: 16px;
  --wg-space-5: 20px;
  --wg-space-6: 24px;
  --wg-space-8: 32px;
  --wg-space-10: 40px;
  --wg-space-12: 48px;

  --wg-radius-sm: 12px;
  --wg-radius-md: 18px;
  --wg-radius-lg: 24px;
  --wg-radius-xl: 32px;
  --wg-radius-pill: 999px;

  --wg-blur-soft: 12px;
  --wg-blur-medium: 22px;
  --wg-blur-strong: 32px;

  --wg-shadow-soft: 0 8px 24px rgba(78, 53, 46, .08);
  --wg-shadow-card: 0 14px 38px rgba(78, 53, 46, .10),
                     0 2px 8px rgba(78, 53, 46, .04);
  --wg-shadow-float: 0 20px 52px rgba(78, 53, 46, .16),
                      0 3px 10px rgba(78, 53, 46, .05);

  --wg-ease-out: cubic-bezier(.2, .8, .2, 1);
  --wg-dur-fast: 140ms;
  --wg-dur-normal: 220ms;
  --wg-dur-slow: 300ms;
}

[data-theme="dark"] {
  color-scheme: dark;
  --wg-canvas: #211E20;
  --wg-canvas-deep: #332A2B;
  --wg-surface: #332D2F;
  --wg-surface-soft: #42393C;
  --wg-text: #FAF3EE;
  --wg-text-muted: #DDD0CC;
  --wg-primary: #F0C1AA;
  --wg-primary-hover: #F6D3C2;
  --wg-primary-ink: #292325;
  --wg-glass-subtle: rgba(55, 45, 47, .65);
  --wg-glass: rgba(55, 45, 47, .76);
  --wg-glass-elevated: rgba(55, 45, 47, .88);
  --wg-glass-stroke: rgba(255, 244, 237, .24);
  --wg-stroke: rgba(255, 244, 237, .14);
  --wg-focus: #F0C1AA;
  --wg-shadow-soft: 0 8px 24px rgba(0, 0, 0, .20);
  --wg-shadow-card: 0 14px 38px rgba(0, 0, 0, .24);
  --wg-shadow-float: 0 20px 52px rgba(0, 0, 0, .30);
}

.wg-app {
  position: relative;
  isolation: isolate;
  min-height: 100vh;
  min-height: 100dvh;
  overflow-x: clip;
  color: var(--wg-text);
  background:
    radial-gradient(ellipse 65% 40% at 95% 8%, rgba(241, 203, 185, .52), transparent 75%),
    radial-gradient(ellipse 60% 48% at 2% 72%, rgba(233, 201, 207, .35), transparent 75%),
    linear-gradient(150deg, var(--wg-canvas), var(--wg-canvas-deep));
  font-family: Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont,
               "Segoe UI", Roboto, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.wg-container {
  width: min(100% - 40px, 560px);
  margin-inline: auto;
  padding-block: calc(20px + env(safe-area-inset-top, 0px))
                 calc(110px + env(safe-area-inset-bottom, 0px));
}

.wg-glass {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border: 1px solid var(--wg-glass-stroke);
  border-radius: var(--wg-radius-lg);
  background: var(--wg-glass);
  -webkit-backdrop-filter: blur(var(--wg-blur-medium)) saturate(120%);
  backdrop-filter: blur(var(--wg-blur-medium)) saturate(120%);
  box-shadow: var(--wg-shadow-card),
              inset 0 1px 0 rgba(255,255,255,.40);
}

/* A tiny luminous edge, never over text or controls. */
.wg-glass::before {
  content: "";
  position: absolute;
  inset: 0 0 auto;
  height: 1px;
  background: linear-gradient(90deg, transparent,
    rgba(255,255,255,.8), transparent);
  pointer-events: none;
}

.wg-glass--subtle {
  background: var(--wg-glass-subtle);
  -webkit-backdrop-filter: blur(var(--wg-blur-soft));
  backdrop-filter: blur(var(--wg-blur-soft));
  box-shadow: var(--wg-shadow-soft);
}

.wg-glass--elevated {
  background: var(--wg-glass-elevated);
  -webkit-backdrop-filter: blur(26px) saturate(115%);
  backdrop-filter: blur(26px) saturate(115%);
  box-shadow: var(--wg-shadow-float);
}

.wg-surface--protected {
  background: var(--wg-surface);
  color: var(--wg-text);
  border: 1px solid var(--wg-stroke);
  border-radius: var(--wg-radius-lg);
}

.wg-card { padding: 20px; }
.wg-hero { padding: 24px; border-radius: var(--wg-radius-xl); }

.wg-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 48px;
  padding: 12px 22px;
  border: 1px solid transparent;
  border-radius: var(--wg-radius-pill);
  font: inherit;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--wg-dur-fast) ease-out,
              transform var(--wg-dur-fast) ease-out;
}

.wg-button--primary {
  background: var(--wg-primary);
  color: var(--wg-primary-ink);
}
.wg-button--primary:hover { background: var(--wg-primary-hover); }
.wg-button--primary:active { transform: scale(.985); }
.wg-button:disabled { cursor: not-allowed; opacity: .55; }

.wg-button:focus-visible,
.wg-focusable:focus-visible {
  outline: 3px solid var(--wg-focus);
  outline-offset: 3px;
}

.wg-input {
  display: block;
  width: 100%;
  min-height: 52px;
  border: 1px solid var(--wg-stroke);
  border-radius: var(--wg-radius-md);
  padding: 12px 16px;
  background: var(--wg-surface);
  color: var(--wg-text);
  font: inherit;
}
.wg-input:focus-visible { outline: 3px solid var(--wg-focus); outline-offset: 2px; }

.wg-bottom-nav {
  position: fixed;
  z-index: 30;
  left: 20px;
  right: 20px;
  bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  max-width: 520px;
  margin-inline: auto;
  min-height: 68px;
  border-radius: var(--wg-radius-pill);
  /* Apply wg-glass wg-glass--elevated as well. */
}

/* Blur is an enhancement: maintain a readable opaque surface without it. */
@supports not ((backdrop-filter: blur(1px)) or
               (-webkit-backdrop-filter: blur(1px))) {
  .wg-glass,
  .wg-glass--subtle,
  .wg-glass--elevated {
    background: var(--wg-surface);
    border-color: var(--wg-stroke);
  }
}

/* User- or browser-requested contrast wins over decoration. */
@media (prefers-contrast: more), (forced-colors: active) {
  .wg-glass,
  .wg-glass--subtle,
  .wg-glass--elevated {
    background: var(--wg-surface);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: none;
    border: 1px solid currentColor;
  }
}

/* Progressive enhancement: this media feature is not universal. */
@media (prefers-reduced-transparency: reduce) {
  .wg-glass,
  .wg-glass--subtle,
  .wg-glass--elevated {
    background: var(--wg-surface);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}

@media (min-width: 768px) {
  .wg-container { width: min(100% - 48px, 760px); }
}
```

### 8.1 Minimal semantic usage

```html
<main class="wg-app">
  <div class="wg-container">
    <header aria-label="Page heading">
      <p class="eyebrow">GOOD MORNING</p>
      <h1>Your space, in balance.</h1>
    </header>

    <section class="wg-glass wg-hero" aria-labelledby="feature-title">
      <h2 id="feature-title">Everything feels lighter.</h2>
      <p>One clear thought, one clear next step.</p>
      <button class="wg-button wg-button--primary" type="button">
        Get started
      </button>
    </section>

    <section class="wg-glass wg-card" aria-label="Your overview">
      <h2>Overview</h2>
      <p>Important information stays readable on every surface.</p>
    </section>
  </div>

  <nav class="wg-glass wg-glass--elevated wg-bottom-nav"
       aria-label="Primary navigation">
    <!-- Implement 3–5 genuine navigation destinations with labels. -->
  </nav>
</main>
```

The HTML above demonstrates structure **only**; content, labels, and navigation destinations must come from the actual product. Do not invent functionality in production.

### 8.2 Technology guidance

- **Web:** Prefer native CSS backgrounds, backdrop blur, logical properties, fluid layout, semantic HTML, and platform-safe-area insets. Use SVG only for simple vector icons/artwork.
- **Angular/React/Vue:** Expose tokens centrally; don't duplicate hard-coded colors or blur values inside components. Keep component state and accessibility native to the framework.
- **iOS:** Prefer platform-provided materials where appropriate; consult current Apple design/documentation and preserve platform navigation behavior.
- **Android:** Follow Android accessibility, system navigation, and edge-to-edge guidance; use native blur/material capabilities only if reliable on target devices.
- **Advanced refraction:** If added, restrict it to one or two important surfaces, provide a CSS-only fallback, measure GPU impact, and test motion sensitivity. Never require shaders just to make the UI usable.

---

## 9. Responsive behavior

| Viewport | Layout | Navigation | Material behavior |
|---|---|---|---|
| 320–374 px | Single column, compact padding | Bottom nav with short labels | Minimize large floating overlays |
| 375–599 px | Single column, 20 px gutters | Floating bottom nav | Canonical presentation |
| 600–1023 px | Centered or 2-column where useful | Bottom nav or side rail | Allow larger cards, same hierarchy |
| ≥ 1024 px | Intentional grid, max-width container | Top/side navigation | Avoid oversized blur regions |

- Validate landscape and split-screen widths independently of nominal device type.
- Test browser 200%/400% zoom and system font scaling; avoid horizontal overflow.
- Use device safe areas and virtual keyboard-aware layouts.
- Never create a fixed-height hero that clips text at larger font sizes.

---

## 10. Accessibility and inclusion

### Required checks

- **WCAG 2.2 AA** as a baseline: normal text at least **4.5:1**, large text at least **3:1**, and required visual UI indicators at least **3:1** where applicable.
- Contrast must be tested **after compositing** actual glass opacity, blur, highlights, and changing imagery.
- All buttons, links, and inputs have text labels or accessible names.
- A clear and persistent `:focus-visible` indication is present.
- Interaction is not communicated only with color, blur, or animation.
- Buttons and links have comfortable target sizes and spacing; target **44–48 px** as the product baseline.
- Support reduced motion and reduced transparency, as well as robust opaque fallbacks.
- Preserve expected text selection, screen reader ordering, headings, form labels, and error announcements.
- Bottom sheets and dialogs manage focus correctly and do not strand keyboard users.
- Check content at max text scaling, in sunlight/high brightness, and against the busiest allowable image.

**Do not** compensate for low contrast by adding huge text shadows. Increase material opacity or provide an opaque protective plate instead.

---

## 11. Performance and quality budget

- Use **one background gradient system** per screen, not many animated overlay layers.
- Prefer no more than **2–3 simultaneously visible large blurred surfaces** on a compact phone. This is an optimization target, not a platform limit.
- Avoid animating `backdrop-filter`, large `filter: blur()` regions, or many overlapping semi-transparent shadows.
- Do not blur the entire application root. Blur bounded surfaces only.
- Avoid heavy canvas/WebGL just for decoration; make advanced effects explicitly optional.
- Responsively size images; use modern image formats and sensible compression.
- Measure runtime behavior on representative lower- and mid-range devices; target **smooth scrolling and responsive inputs**, not merely static screenshot fidelity.
- Respect user power-saving, accessibility, and platform limitations.

---

## 12. Screen design blueprint

For each new screen, follow this order:

1. **Job to be done:** Name the single most important user outcome.
2. **Information hierarchy:** Define one H1, up to two priority actions, and clear secondary content.
3. **Wireframe without effects:** Confirm usable layout in flat grayscale.
4. **Layering:** Assign P0–P4 and decide which *few* elements deserve glass.
5. **Material:** Apply correct glass token based on content density and backdrop.
6. **Color:** Introduce warm background and one controlled accent.
7. **Interaction states:** Specify loading, empty, success, error, disabled, focus, and pressed states.
8. **Accessibility:** Validate real contrast, keyboard behavior, text scaling, semantics.
9. **Performance:** Profile scroll, composite layers, images, and low-power behavior.
10. **Visual QA:** Compare with the aesthetic contract below, not by reproducing a reference screenshot pixel-for-pixel.

### Suggested mobile home screen anatomy

- **Top 12–18%:** compact header, greeting or title, one utility action.
- **Next 25–35%:** principal hero panel with a single focal message/action.
- **Middle:** two or three appropriately spaced content groups.
- **Bottom:** floating glass navigation within safe areas.
- **Ambient lighting:** mostly visible in negative space around cards, not behind the densest text.

Percentages are mockup guidance only; real content and accessibility may change the layout.

---

## 13. AI-assisted design and image generation brief

Use this only for **visual concept generation**. It is not an implementation spec and cannot replace real UI components.

### Positive prompt

> Premium mobile application interface, warm ambient glassmorphism, softly frosted translucent panels with fine luminous edges, welcoming ivory and muted peach palette, gentle blush-and-sand gradients, delicate diffuse daylight, carefully layered spatial depth, smooth curved shapes and pill controls, generous negative space, one clear hero panel, excellent typographic contrast, minimalist editorial hierarchy, sophisticated soft shadows, tactile yet restrained, photorealistic material quality, premium product UI, polished vertical composition.

### Negative prompt

> Low contrast, unreadable typography, harsh or black shadows, clutter, overlapping panels, overly complex controls, sharp corners, saturated neon, cyberpunk lighting, cold blue glass, gaudy rainbow gradients, heavy bloom, chromatic aberration, overdone reflections, pixelation, noisy textures, watermarks, visual artifacts, fake text, tiny tap targets, illegible icons, unnecessary 3D decoration.

### Renderer metadata

```text
Aspect ratio: 9:16 (presentation render only)
Style: raw / restrained realism
Stylization: 250 when supported by the image generator
Reference direction: warm frosted glass, soft ambient light, layered depth
```

The exact flags `--ar 9:16 --style raw --stylize 250` are **generator-specific**, not universal CSS or production UI parameters. Never pass these blindly to unsupported image tools.

---

## 14. Forbidden patterns

- Making **every** button, text paragraph, and data cell its own glass card.
- Putting white or pale gray text directly on bright, variable or translucent imagery.
- Using extreme backdrop blur as a substitute for a visual hierarchy.
- Combining several bright spotlights, glass borders, glows, and floating shadows on a single screen.
- Using shimmer, 3D rotation, and parallax together on every interaction.
- Using frosted controls without visible active, pressed, focus, and disabled states.
- Treating 9:16 as a hardcoded application viewport.
- Using static mockup text, fake controls, or image-only text as real UI.
- Claiming CSS blur is physically accurate liquid-glass refraction.
- Sacrificing WCAG contrast or user preferences for an aesthetic screenshot.

---

## 15. Definition of done / design review checklist

A screen is ready for release only if all relevant checks pass:

- [ ] The UI has **one clear focal point** and an obvious next action.
- [ ] The aesthetic reads as **warm, softly lit, layered, and premium**.
- [ ] At least **70% of the composition feels calm** rather than heavily decorated.
- [ ] Frosted panels use the approved material tokens consistently.
- [ ] Text remains readable on the **worst possible background state**.
- [ ] All controls work without blur and without animation.
- [ ] Visual hierarchy is clear in grayscale / flat-mode review.
- [ ] No unnecessary overlapping glass surfaces or obstructed content.
- [ ] Primary and secondary actions have correct semantic states.
- [ ] Touch targets, focus visibility, and keyboard paths pass review.
- [ ] Dynamic text, reduced motion, contrast preferences, and screen reader paths are tested.
- [ ] Mobile safe areas and fixed bottom navigation do not cover content.
- [ ] Layout passes compact-phone, large-phone, tablet, and desktop checks when supported.
- [ ] No visual assets are pixelated, stretched, or watermarked.
- [ ] Performance remains acceptable on a representative mid-range device.
- [ ] The result is visually **inspired by**, not a copied layout or branded imitation of, the reference.

---

## 16. Rules for coding agents

When implementing or modifying a UI using this design system:

1. **Read this file first.** Treat the tokens, contrast rules, and component contracts as hard constraints.
2. **Audit existing UI and identify the user flow** before restyling. Do not remove functional affordances to make a screenshot prettier.
3. Reuse existing business logic, state management, routing, accessibility primitives, and validated components where possible.
4. **Centralize tokens** and ensure all new components consume them; avoid scattered hex values or ad-hoc blur/radii.
5. Default to warm light mode; dark mode only when the project supports it properly.
6. Keep structure semantic and responsive. Build first at 390 px, then validate 320 px, 430 px, tablet, and desktop.
7. Treat glass as optional enhancement: always produce a nonblur/fallback material that works.
8. Keep motion restrained and reduce it for accessibility.
9. Validate all required states and interactions, not just the happy-path screenshot.
10. Report implementation evidence: changed files, components, before/after screenshots if available, accessibility checks, performance observations, and unresolved issues.
11. Do not claim compliance without actually testing it. Note device/browser coverage and limitations.
12. Do not copy proprietary UI assets or imply affiliation with Apple, Instagram, or the referenced concept designer.

**Final creative test:** If turning off blur makes the product confusing, fix the structure. If turning blur back on makes it harder to read, fix the glass.

---

## 17. References and provenance

1. [Liquid Glass Design — selected reference](https://liquidglassdesign.com/gallery/4unofficial-ui-on-apple-vision-pro-shows-how): visual brief and aesthetic descriptors; the site credits Sarang Sheth for the article.
2. [Yanko Design — What if Instagram Went Spatial?](https://www.yankodesign.com/2023/09/01/what-if-instagram-went-spatial-unofficial-ui-on-apple-vision-pro-shows-how/amp/): background on the unofficial spatial Instagram concept; identifies designer Ahmed Hafez.
3. [Apple Developer — Liquid Glass](https://developer.apple.com/documentation/TechnologyOverviews/liquid-glass): current native-platform principles and material guidance.
4. [Apple Developer — Spatial layout](https://developer.apple.com/design/human-interface-guidelines/spatial-layout): hierarchy, depth, comfort, and spatial layout considerations.

**License/attribution note:** Links are references, not permissions to reuse brand assets, source code, or artwork. The colors, tokens, measurements, CSS recipes, and component rules in this file are an original implementation-oriented interpretation of the user's art direction, not values extracted from the linked image.
