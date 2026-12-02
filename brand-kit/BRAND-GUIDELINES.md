# Converge — Brand Identity & Logo Usage Guide

**Selected Direction:** **Focal C** (Eccentric Nested Letterform)  
**Concept:** Two eccentric nested **C** arcs accelerating forward toward a live focal core — symbolizing scattered multi-platform creator signals (Instagram, YouTube, Snapchat) and independent Brand & Agency workspaces converging cleanly into one verifiable point of truth.

---

## 1. Colour Palette

| Role | Name | HEX | RGB | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary** | Signal Vermilion | `#F54E26` | `245, 78, 38` | App tile fill, primary CTAs, live highlights |
| **Ground (Dark)** | Deep Ink | `#111111` | `17, 17, 17` | Outer C arc, focal core, borders, light-mode typography |
| **Ground (Light)** | Warm Cream | `#FFF6E8` | `255, 246, 232` | Inner telemetry C arc, dark-mode typography |
| **Canvas (Dark UI)** | Charcoal | `#1C1C1C` | `28, 28, 28` | Dark theme app background |
| **Canvas (Light UI)** | Editorial Paper | `#F5F0E6` | `245, 240, 230` | Light theme app background |

---

## 2. Clear Space & Minimum Sizes

- **Clear space (`X`):** Measure `X` as the diameter of the focal core dot (`1/4` of the inner C height). Keep at least `2X` of empty space on all four sides of the symbol or lockup.
- **Minimum digital size:**
  - **Primary symbol tile:** `24 px` (use `converge-favicon-small.svg` / `favicon-16x16.png` at `16 px` — widened breathing gaps for crisp pixel rendering).
  - **Horizontal lockup:** `120 px` wide minimum.
  - **Stacked lockup:** `80 px` wide minimum.
- **Minimum print size:** `12 mm` symbol / `30 mm` horizontal lockup.

---

## 3. Approved Variants (`brand-kit/svg/` & `brand-kit/png/`)

| File | When to Use |
| :--- | :--- |
| `converge-symbol-color.svg` | Primary navbar icon, app icon, avatars, light & dark UI |
| `converge-favicon-small.svg` | Small-size cut (`16–32 px`) with optically opened ring gaps |
| `converge-mark-color-light.svg` | Bare unboxed mark on cream/white paper & PDF reports |
| `converge-mark-color-dark.svg` | Bare unboxed mark on charcoal/black surfaces (optically thinned) |
| `converge-mark-black.svg` | Single-ink print, monochrome invoices, stamps |
| `converge-mark-white.svg` | Reversed single-ink white on dark photography (thinned ~4% against irradiation bloom) |
| `converge-mark-mono-vermilion.svg` | Brand mono accent watermark |
| `converge-lockup-horizontal-light.svg` | Primary header/deck lockup on light backgrounds (100% outlined paths — zero `<text>` dependency) |
| `converge-lockup-horizontal-dark.svg` | Primary header/deck lockup on dark backgrounds |
| `converge-lockup-horizontal-black.svg` / `-white.svg` | One-colour horizontal lockups |
| `converge-lockup-stacked-light.svg` / `-dark.svg` | Square cards, splash screens, merchandise, social avatars |

---

## 4. Misuse Rules

- Do **not** stretch, skew, or rotate the Focal C mark.
- Do **not** place unboxed `#111111` ink on dark backgrounds without switching to `converge-mark-white.svg` or `converge-mark-color-dark.svg`.
- Do **not** re-typeset the lockup in an arbitrary system font — use the custom-outlined lockup SVGs (`CONVERGE` is paired with `Antonio` Bold Condensed for UI headlines and `DM Sans` for body copy).
- Do **not** add drop shadows, glows, or gradients inside the mark itself.

---

## 5. Production Notes

- All SVG masters use **pure filled paths** (zero un-expanded strokes, zero `<text>` tags, zero filters, zero embedded rasters).
- *Trademark note:* Automated design checks cannot guarantee legal trademark clearance. Run a trademark database and reverse-image search before formal registration.
