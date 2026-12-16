---
name: AXISNET Sprint & Release Dashboard
description: Transit Line operational system for rapid daily-standup scannability, inline editing, and AA contrast in light and dark modes.
colors:
  plum-navy: "#1e1338"
  plum-abyss: "#130d24"
  axis-violet: "#6d28d9"
  axis-violet-hover: "#5b21b6"
  axis-violet-bright: "#a78bfa"
  canvas-porcelain: "#f6f7f9"
  canvas-obsidian: "#0f1420"
  surface-white: "#ffffff"
  surface-obsidian: "#161d2e"
  border-hairline-light: "#dfe4ec"
  border-hairline-dark: "#27324a"
  ink-primary-light: "#0f172a"
  ink-muted-light: "#475569"
  ink-primary-dark: "#f1f5f9"
  ink-muted-dark: "#94a3b8"
  ocean-sky: "#0369a1"
  emerald-rail: "#047857"
  coral-signal: "#be123c"
  amber-caution: "#b45309"
typography:
  display:
    fontFamily: "'Barlow', 'Figtree', system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "'Barlow', 'Figtree', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "'Barlow', 'Figtree', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Figtree', system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "'JetBrains Mono', ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
    fontFeature: "\"tnum\" 1"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "14px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.axis-violet}"
    textColor: "{colors.surface-white}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.axis-violet-hover}"
  nav-tab-active:
    backgroundColor: "{colors.axis-violet}"
    textColor: "{colors.surface-white}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  station-stop-pill:
    backgroundColor: "{colors.canvas-porcelain}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  kpi-summary-card:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.display}"
    rounded: "{rounded.lg}"
    padding: "16px"
  inline-status-select:
    backgroundColor: "{colors.canvas-porcelain}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "4px 10px"
  table-sticky-cell:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.body}"
    padding: "12px 14px"
  surface-modal:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary-light}"
    rounded: "{rounded.lg}"
    padding: "20px"
---

# Design System: AXISNET Sprint & Release Dashboard

## Overview
**Creative North Star: "Transit Line"**

AXISNET Sprint & Release Dashboard adopts a high-discipline civic transit wayfinding model inspired by MRT Jakarta route maps and industrial flight boards. Information sits on calm Daylight Porcelain and Obsidian Night surfaces anchored by a Deep Plum-Navy command header and station-stop route ribbon so engineering squads can run 10:30 WIB Daily Standups under laptop glare or office projectors without eye strain.

Every structural choice optimizes for dense inline scanning over decorative flourish. We reject ambient glassmorphic blobs, generic neon dark-mode glows, low-contrast micro-text under 12px, bounce animations, and translucent sticky columns that smear scrolling data underneath.

**Key Characteristics:**
- Deep Plum-Navy top shell paired with a two-tier navigation rail and connected Sprint & Release Station-Stop Route Bar.
- Crisp tabular typography coupling geometric Barlow headings, neutral Figtree prose, and JetBrains Mono numeric readouts.
- Strict opaque frozen table columns on Sprint Backlog so Feature Name, Standup Notes, Overall Status, and Row Actions scroll cleanly without bleed-through.
- WCAG 2.1 AA contrast ratios (>= 4.5:1 for normal text and white-label accents) across both light and dark themes and all five selectable accent palettes.

## Colors
Restrained slate grounds carry 90% of the viewport while calibrated deep accents reserve saturation strictly for route landmarks, active tabs, and critical blockers.

### Primary
- **AXIS Plum-Navy** (`#1e1338`): Command top shell background in light mode (`#130d24` in dark mode), anchoring identity and separating navigation controls from working canvas.
- **AXIS Transit Violet** (`#6d28d9`): Default interactive primary accent for active route tabs, primary action buttons, and light-mode focus rings (`#5b21b6` hover state; `#a78bfa` focus ring in dark mode).

### Secondary
- **Ocean Sky** (`#0369a1`): Optional Theme Studio accent and Story Points capacity indicator.
- **Emerald Rail** (`#047857`): Optional Theme Studio accent, completed release readiness, and Store Item action buttons (`#047857` / `#065f46` active states).
- **Coral Signal** (`#be123c`): Critical blockers, Hold/PM Action badges, form validation errors, and destructive confirmation controls.
- **Amber Caution** (`#b45309`): Unestimated 0-point items with assigned PICs, Carry-over tags, and pending release review states.

### Neutral
- **Daylight Porcelain** (`#f6f7f9`): Primary light canvas beneath crisp Pure White cards (`#ffffff`) and slate hairline borders (`#dfe4ec`).
- **Ink Obsidian** (`#0f172a`) & **Slate Muted** (`#475569`): Primary and secondary light-mode copy ensuring readable screen-share typography.
- **Obsidian Night** (`#0f1420`) & **Elevated Dark Surface** (`#161d2e`): Dark-mode canvas and card planes framed by slate hairlines (`#27324a`), avoiding pitch-black `#000000` crush.
- **Moonlight Ink** (`#f1f5f9`) & **Cool Muted** (`#94a3b8`): Primary and secondary dark-mode copy with guaranteed AA legibility.

### Named Rules
**The 100% Opaque Sticky Rule.** Frozen left and right table cells in Sprint Backlog must never inherit transparent or alpha-tinted row backgrounds; solid white (`#ffffff`) in light mode and elevated dark slate (`#161d2e`) in dark mode prevent scrolling cell text from bleeding behind pinned columns.
**The Restrained Saturation Rule.** Accent colors (`#6d28d9`, `#0369a1`, `#047857`, `#be123c`, `#b45309`) are permitted only on primary actions, active station indicators, and semantic status pills—never as full-screen background gradients or ambient glow blurs.
**The Dotted Disabled Rule.** Read-only `<select>` controls inside tables strip dropdown chevrons and apply dotted borders (`border-style: dotted`) at subtle opacity so Viewers immediately distinguish locked permissions from editable controls.

## Typography
**Display / Body / Label-Mono Fonts:** `'Barlow'` for condensed display clarity on headings and KPI numerals, `'Figtree'` for readable 14px operational rows and notes, and `'JetBrains Mono'` with mandatory tabular numerals (`font-variant-numeric: tabular-nums`) on ticket keys, station codes, and numeric metrics.

### Hierarchy
- **Display** (Barlow ExtraBold `800`, `1.875rem` / `30px`, line-height `1.15`, tracking `-0.01em`): KPI summary figures and hero metrics.
- **Headline** (Barlow Bold `700`, `1.125rem` / `18px`, line-height `1.3`, tracking `-0.01em`): Modal titles, auth card headings, and major section headers.
- **Title** (Barlow Bold `700`, `0.875rem` / `14px`, line-height `1.35`, tracking `-0.01em`): Navigation tabs, card titles, and primary button labels.
- **Body** (Figtree Medium `500`, `0.875rem` / `14px`, line-height `1.5`): Table cells, standup notes, modal form labels, and guidance copy.
- **Label / Mono** (JetBrains Mono Bold `700`, `0.75rem` / `12px`, line-height `1.33`, tabular numerals): Jira keys, transit stop codes, badges, and table column numbers; operational labels inside `#screen-app` clamp to a `12px` minimum floor.

## Layout
Full-width workspace fluid up to `1600px` (`max-w-[1600px]`), using `16px` horizontal gutters on mobile scaling to `24px` (`px-4 sm:px-6`). Desktop (`>= 768px`) pins the header while mobile viewports unpin `<header>` (`position: static`) to preserve vertical viewport area.

- **Two-Tier Command Header**: Plum-Navy brand/utility strip above a sticky Navigation & Sprint/Release Station-Stop Rail.
- **Standup-First Dashboard Ordering**: Blockers Watchlist and Release Readiness Summary sit directly above the fold, followed by filterable KPI cards, Category/Status charts, collapsible `<details open>` PIC Workload, and Recent Activity.
- **Backlog Clamped Table Geometry**: Responsive CSS custom properties govern pinned columns (`--col-no: 2.25rem`, `--col-feature: clamp(13rem, 16vw, 16.5rem)`, `--col-actions: 5.75rem`, `--col-status: 7.75rem`, `--col-notes: clamp(16.5rem, 20vw, 21rem)`, widening to `clamp(20.5rem, 26vw, 27rem)` when Notes Lebar is toggled).

## Elevation & Depth
Surfaces rely primarily on hairline separation (`1px solid #dfe4ec` light / `#27324a` dark) with flat tonal layering (`#f6f7f9` canvas -> `#ffffff` card; `#0f1420` canvas -> `#161d2e` card). No multi-layered ambient blur blobs or colored dark-mode box shadows exist.

**Shadow Vocabulary:**
- **Transit Card Low** (`0 1px 3px rgba(15, 23, 42, 0.06)` light / `0 2px 8px rgba(0, 0, 0, 0.36)` dark): Default card containment edge in Transit Line finish (`glass` mode).
- **Sticky Rail Divider Shadow** (`-8px 0 14px -8px rgba(15, 23, 42, 0.12)` light / `-8px 0 16px -8px rgba(0, 0, 0, 0.36)` dark): Directional horizontal clip separator indicating scrollable columns sliding beneath frozen Notes or Status panes.
- **Hairline Finish** (`none`): Zero shadow mode (`linear` preset) relying purely on crisp 1px borders.

**The Flat Operational Horizon Rule.** Elevation signals scroll boundaries and modal dialogs, never decorative widget hierarchy. Cards at rest stay flush on 1px borders and tighten border contrast on hover rather than leaping with heavy scale transforms.

## Shapes
Controlled rectangular geometry communicates engineering discipline: crisp `6px` small corners on inline controls and buttons, `8px` (`0.5rem`) on flat cards and tabs, `12px` (`0.75rem`) standard card/dialog radius, and `14px` (`0.875rem`) on Transit Signal surface cards, reserving full `9999px` pill geometry strictly for connected Transit Station Stop indicators and status badges. All interactive preview tiles clip overflow (`overflow: hidden`) cleanly without spilling corner badges outside bounds.

## Components

### Primary Button
Direct-action trigger carrying solid calibrated accent fill (`#6d28d9`) and crisp pure white Barlow label (`14px`, `700`). Gently curves edges (`8px` radius) with `8px 14px` padding (`min-height: 28px`, scaling to `40px` on coarse touch pointers). Shifts to deep violet (`#5b21b6`) on hover, shows a 2px high-contrast accent outline offset `2px` on `:focus-visible`, scales subtly on active press, and dims cleanly (`opacity: 0.72`, dotted border or disabled cursor) when restricted.

### Transit Navigation Tab
Horizontal wayfinding tab inside the secondary navigation rail combining a Lucide icon and concise uppercase-aware Barlow label (`12px–14px`, `600` idle / `700` active). Uses `8px` radius and `6px 12px` padding. Active tab highlights solidly in `{colors.axis-violet}` (`aria-current="page"`) with white ink; idle tabs render `#475569` (light) / `#cbd5e1` (dark) shifting smoothly over subtle slate hover backgrounds.

### Station-Stop Route Pill
Signature Transit Line timeline pill linking active Sprint cadence (`SP-XX`) and Release Target (`vX.X.X`) across horizontal connector lines inside `#transitRouteBar`. Uses pill shape (`9999px`), `4px 10px` padding, JetBrains Mono code readout (`11px–12px`), and an 8px semantic status dot. Interactive hover swaps background to soft accent tint without displacing neighboring stations.

### KPI Summary Card
Scannable standup metric button (`<button type="button">` drill-down) pairing an uppercase muted label (`11px`–`12px`), icon badge, and animated Barlow ExtraBold tabular counter (`30px`). Framed in `12px` radius with `16px` padding (`#ffffff` / `#161d2e`). Focus-visible displays a 2px crisp accent ring; hover highlights the border accent (`#6d28d9`) without bounce animation.

### Inline Table Status & Points Control
Compact select or numeric cell inside Sprint Backlog and Deploy tables designed for rapid standup updates (`8px` radius, `4px 10px` padding, `min-height: 28px` / `40px` coarse). Editable selects show custom SVG dropdown chevrons and shift to solid 2px focus outlines; read-only controls strip chevrons and render flat dotted borders so permission boundaries stay legible without squinting.

### Sticky Frozen Table Cell
Pinned row anchor (`No.`, `Feature Name`, optional `Standup Notes`, `Overall Status`, `Actions`) riding inside responsive `clamp()` widths. Uses `100%` opaque backgrounds (`#ffffff` light / `#161d2e` dark, transitioning cleanly to `#f8fafc` / `#1c2538` on row hover) separated from horizontal scroll tracks by a directional divider shadow.

### Modal Dialog & Command Popover
Centered dialog (`role="dialog" aria-modal="true"`) or viewport-clamped popover (`#uiStudioPopover`, `#brandDoodlePopover`, `#profilePopover`) organized into clean fieldset sections (`12px` radius, `20px` padding). Mobile viewports (`< 640px`) anchor popovers `0.75rem` from viewport edges (`position: fixed`) to guarantee zero horizontal clipping; Escape key closes the active surface predictably.

## Do's and Don'ts

### Do:
- **Do** enforce WCAG 2.1 AA contrast (>= 4.5:1) using deep `#6d28d9` / `#0369a1` / `#047857` / `#be123c` / `#b45309` foregrounds and solid opaque backgrounds (`#ffffff` light, `#161d2e` dark) on all sticky table columns.
- **Do** format numbers, points, dates, and Jira keys with tabular numerals (`JetBrains Mono` or `.kpi-value` tabular figures) so vertical columns align cleanly during screen shares.
- **Do** render every interactive drill-down card, Kanban status control, and table edit input with accessible keyboard navigation (`<button type="button">` or `tabindex="0" role="button"`), `aria-label`, and visible `:focus-visible` outlines.
- **Do** respect `@media (prefers-reduced-motion: reduce)` by halting continuous doodle animations, disabling hover scale transforms, and suppressing confetti bursts even when confetti is toggled on.

### Don't:
- **Don't** lower micro-text inside operational tables below `12px` (`0.75rem`), re-introduce generic `Inter` font links, or trigger unrequested celebratory confetti before a user opts in via Theme Studio.
- **Don't** apply semi-transparent `bg-white/70` or `dark:bg-slate-900/70` glass layers onto sticky table cells or sticky headers where scrolled cells bleed through.
- **Don't** animate dark-mode cards with glowing outer box shadows, spring-bounce easing (`cubic-bezier` overshoots above `1`), or unrequested full-bleed decorative gradients.
- **Don't** leave bare `<img>` elements with empty `src=""` or missing `src` attributes when no avatar exists; assign a zero-network `1x1` transparent SVG data URI placeholder on hidden slots while keeping avatar initials visible.
