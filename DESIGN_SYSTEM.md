---
name: "Craveo — Taste something new"
description: "Editorial Food Zine meets Shoppable Video Network: warm paper surfaces, Deep Slate Ink, Craveo Coral, Electric Lime, and Fraunces/DM Sans/DM Mono typography."
---

## Overview

**craveo** (*"Taste something new"*) is a visual food discovery platform for local restaurants and hungry people. Built around the core loop—*Watch a local food moment → understand the dish → trust it → order it → review it*—the aesthetic blends **Editorial Food Zine** with a **Shoppable Video Network**. Unlike neon-plastic delivery apps, Craveo feels like an honest, food-obsessed neighborhood magazine: warm paper surfaces, sharp 0px editorial cards with 1px rules, circular stamps, and transparent trust provenance.

## Colors

Craveo's palette pairs **Warm Editorial Paper** (`#f3f0e9`) and **Warm Ivory** (`#fbfaf6`) with **Deep Slate Ink** (`#18272d`), anchored by **Craveo Coral** (`#ff684d`, hover `#e4533b`) for primary CTAs and italic keyword emphasis, **Electric Lime** (`#c6e86b`) for category tags and verified-order badges, and **Heritage Emerald** (`#264d45` with `#c1e18e` labels) for the live food map panel.

Supporting mood and card accents include **Spicy Coral** (`#ff795c`), **Saffron Gold** (`#f6bd4b`), **Mint Teal** (`#9fd8d1`), **Soft Lavender** (`#d4b3f4`), and **Fresh Pistachio** (`#b9de74`). Hairline dividers use `rgba(24, 39, 45, 0.16)` (`Editorial Rule`).

```yaml
colors:
  deep-slate-ink: "#18272d"
  soft-slate: "#536269"
  warm-paper: "#f3f0e9"
  sand-paper: "#e7e1d6"
  warm-ivory: "#fbfaf6"
  craveo-coral: "#ff684d"
  craveo-coral-hover: "#e4533b"
  electric-lime: "#c6e86b"
  heritage-emerald: "#264d45"
  heritage-emerald-label: "#c1e18e"
  spicy-coral: "#ff795c"
  saffron-gold: "#f6bd4b"
  mint-teal: "#9fd8d1"
  soft-lavender: "#d4b3f4"
  fresh-pistachio: "#b9de74"
  light:
    primary: "#18272d"
    on-primary: "#fbfaf6"
    primary-container: "#ff684d"
    on-primary-container: "#18272d"
    secondary: "#264d45"
    on-secondary: "#fbfaf6"
    secondary-container: "#c6e86b"
    on-secondary-container: "#18272d"
    tertiary: "#e4533b"
    on-tertiary: "#1D1C1C"
    tertiary-container: "#f6bd4b"
    on-tertiary-container: "#18272d"
    error: "#b41340"
    on-error: "#fbfaf6"
    background: "#f3f0e9"
    on-background: "#18272d"
    surface: "#f3f0e9"
    surface-container-lowest: "#fbfaf6"
    surface-container-low: "#e7e1d6"
    surface-container: "#e7e1d6"
    surface-container-high: "#ded7ca"
    surface-container-highest: "#d4ccbe"
    on-surface: "#18272d"
    surface-variant: "#e7e1d6"
    on-surface-variant: "#536269"
    outline: "#536269"
    outline-variant: "#cfd0cb"
  dark:
    primary: "#ff684d"
    on-primary: "#18272d"
    primary-container: "#e4533b"
    on-primary-container: "#1D1C1C"
    secondary: "#c6e86b"
    on-secondary: "#18272d"
    secondary-container: "#264d45"
    on-secondary-container: "#c1e18e"
    background: "#18272d"
    on-background: "#f3f0e9"
    surface: "#18272d"
    surface-container-lowest: "#111c21"
    surface-container-low: "#1e3037"
    surface-container: "#243840"
    surface-container-high: "#2c434d"
    on-surface: "#f3f0e9"
    on-surface-variant: "#b4c1c6"
    outline: "#536269"
    outline-variant: "#324952"
```

## Typography

Craveo pairs **Fraunces** (Editorial Serif, weights 500 & 600, calibrated negative tracking `-0.035em` on display and `-0.02em` on headlines, with italic emphasis on emotional keywords in Craveo Coral `#ff684d`) with **DM Sans** (Geometric Sans, weights 400–700) on a `1.25` modular scale for clean UI copy and **DM Mono** (400 & 500) for uppercase tracked eyebrows (`letter-spacing: 0.12em`), tabular prices, ETAs, ratings, and trust-provenance source badges.

```yaml
typography:
  display-lg:
    fontFamily: "Fraunces"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 58px
    letterSpacing: -1.96px
  display-lg-mobile:
    fontFamily: "Fraunces"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -1.12px
  display-md:
    fontFamily: "Fraunces"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -1.26px
  display-md-mobile:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.56px
  headline-lg:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 32px
    letterSpacing: -0.56px
  headline-md:
    fontFamily: "Fraunces"
    fontSize: 22px
    fontWeight: 500
    lineHeight: 26px
    letterSpacing: -0.44px
  title-lg:
    fontFamily: "DM Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "DM Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "DM Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 1.2px
  mono-md:
    fontFamily: "DM Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Magazine-style editorial grid on **Warm Editorial Paper** (`#f3f0e9`), divided by crisp `1px` `rgba(24, 39, 45, 0.16)` rules. Desktop uses a `1280px` max-width editorial grid with `24px` gutters; mobile uses `16px` page margins with a floating pill bottom navigation bar.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

No soft drop shadows on cards or modals. Depth comes from **surface contrast** (**Warm Ivory** `#fbfaf6` cards and **Deep Slate Ink** `#18272d` signal hero / checkout bill cards resting on **Warm Editorial Paper** `#f3f0e9`) and crisp `1px` `rgba(24, 39, 45, 0.16)` borders.

## Shapes

**Geometry Contrast:** Sharp rectangular cards, modals, and partner panels (`0px` border radius, `1px` crisp borders) contrasted deliberately with circular stamps (`HOT RIGHT NOW`), circular icon buttons (`9999px`), and the floating pill bottom navigation.

```yaml
rounded:
  none: 0px
  sm: 0px
  DEFAULT: 0px
  md: 0px
  lg: 0px
  xl: 0px
  full: 9999px
```

## Motion & Micro-interaction

Snappy, tactile transitions (`120ms` ease-out) for button hovers (`#ff684d` → `#e4533b`), pill nav states, and Reels card focus. Respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and `background-color`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Personality:** Warm, local-first, honest, food-obsessed, zero-fluff.
- **Trust Provenance UI:** Ratings and video sources are never hidden or blended (`Restaurant`, `Verified order`, `Google Maps`, `Zomato`, `Swiggy`, `Craveo diners` always display distinctly).
- **Signature Copy:** *"Taste something new"*, *"Find the next thing you'll crave."*, *"Small plates, big opinions, and the places worth leaving home for."*, *"One score is not the story."*, *"One very good decision."* (Checkout), *"Made for people who plan their day around lunch."* (Footer).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
